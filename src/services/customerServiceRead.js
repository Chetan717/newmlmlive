import { getFunctions, httpsCallable } from "firebase/functions";
import { app, auth } from "@firebase-config";

const read = httpsCallable(getFunctions(app, "asia-south1"), "customerServiceRead");
const pending = new Map();
export const videoHomeReadEnabled = import.meta.env.VITE_VIDEO_HOME_READ === "true";

export function customerServiceRead(action, params = {}) {
  const user = auth.currentUser;
  if (!user) return Promise.reject(new Error("Please sign in again."));
  const key = JSON.stringify([user.uid, action, params]);
  if (pending.has(key)) return pending.get(key);
  const request = read({ ...params, action }).then(({ data }) => {
    if (user !== auth.currentUser) throw new Error("Your account changed. Refresh this screen.");
    return data;
  }).finally(() => pending.delete(key));
  pending.set(key, request);
  return request;
}
