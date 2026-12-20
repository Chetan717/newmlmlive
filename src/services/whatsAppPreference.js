import { getFunctions, httpsCallable } from "firebase/functions";
import { app } from "@firebase-config";

const api = httpsCallable(getFunctions(app, "asia-south1"), "customerWhatsApp", { timeout: 15000 });
export async function whatsAppPreference(action, options = {}) {
  const { data } = await api({ action, ...options });
  return data.enabled === true;
}

export async function loadWhatsAppPreferences() {
  const { data } = await api({ action: "get" });
  return { enabled: data.enabled === true, designs: data.designs === true };
}

export async function setDesignPreference(enabled) {
  const { data } = await api({ action: "design", enabled });
  if (data.designs !== enabled) throw new Error("Preference not confirmed.");
  return data.designs;
}
