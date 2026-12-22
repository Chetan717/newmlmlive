// MLMLIVE monitoring v2
import { monPoster } from './monitorQueue.mjs';
import { doc, serverTimestamp, updateDoc } from "firebase/firestore";
import { getFunctions, httpsCallable } from "firebase/functions";
import { app, db, auth } from "@firebase-config";
import { COLLECTIONS } from "../collections";

export const LAST_DOWNLOAD_FIELD = "lastDownloadAt";
const activityFunctions = getFunctions(app, "us-central1");
const recordUserDownload = httpsCallable(
  activityFunctions,
  "recordUserDownload",
);

function safeDocumentId(value) {
  const id = String(value || "").trim();
  return /^[A-Za-z0-9_-]{1,128}$/.test(id) ? id : "";
}

// Share only an in-flight timestamp update for this exact account and document.
// Do not persist IDs or queue work across logouts. No new telemetry requests.
const pending = new WeakMap();
export async function recordImageDownload({ userDocumentId, graphic, templateType, subType } = {}) {
  void monPoster("download",graphic,templateType,subType);
  const safeId = safeDocumentId(userDocumentId);
  const owner = auth.currentUser;
  if (!owner || !safeId) return saveTimestamp(safeId, owner);
  let saves = pending.get(owner);
  if (!saves) {
    saves = new Map();
    pending.set(owner, saves);
  }
  if (saves.has(safeId)) return saves.get(safeId);
  const write = saveTimestamp(safeId, owner).finally(() => saves.delete(safeId));
  saves.set(safeId, write);
  return write;
}

// Use the zero-read client write first. If production rules reject that write,
// the authenticated callable verifies the signed-in mobile and updates only
// that user's existing document.
async function saveTimestamp(safeId, owner) {
  if (safeId) {
    try {
      await updateDoc(doc(db, COLLECTIONS.USERS, safeId), {
        [LAST_DOWNLOAD_FIELD]: serverTimestamp(),
      });
      return { ok: true, mode: "direct" };
    } catch {
      // Continue to the secure server fallback below.
    }
  }

  if (auth.currentUser !== owner) throw new Error("Download session changed.");
  const result = await recordUserDownload({
    userDocumentId: safeId || null,
  });
  if (result.data?.ok !== true) {
    throw new Error("Last Download timestamp was not saved.");
  }
  return { ok: true, mode: "server" };
}
