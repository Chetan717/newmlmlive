import { getFunctions, httpsCallable } from "firebase/functions";
import { app } from "@firebase-config";

const api = httpsCallable(getFunctions(app, "asia-south1"), "customerWhatsApp", { timeout: 15000 });
export async function whatsAppPreference(action, options = {}) {
  const { data } = await api({ action, ...options });
  return data.enabled === true;
}
