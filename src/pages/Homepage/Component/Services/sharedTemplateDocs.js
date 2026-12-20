import { auth } from "@firebase-config";
import { getDocs, queryEqual } from "firebase/firestore";

// Share only identical, concurrent fallback requests during the same login.
const sessions = new WeakMap();
export function sharedTemplateDocs(q) {
  const user = auth.currentUser;
  if (!user) return getDocs(q);
  if (!sessions.has(user)) sessions.set(user, new Set());
  const entries = sessions.get(user);
  for (const entry of entries) {
    if (Date.now() - entry.ts < 8000 && queryEqual(entry.q, q)) return entry.request;
  }
  if (entries.size >= 32) return getDocs(q);
  const entry = { q, ts: Date.now() };
  entry.request = getDocs(q).finally(() => entries.delete(entry));
  entries.add(entry);
  return entry.request;
}
