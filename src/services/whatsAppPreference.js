import { alerts } from "./cloudAlerts";

const api = alerts("customerWhatsApp", { timeout: 15000 });
export async function whatsAppPreference(action, options = {}) {
  const { data } = await api({ action, ...options });
  return data.enabled === true;
}

export async function loadWhatsAppPreferences() {
  const { data } = await api({ action: "get" });
  return {
    enabled: data.enabled === true,
    designs: data.designs === true,
    reminders: data.reminders === true,
  };
}

export async function setDesignPreference(enabled) {
  const { data } = await api({ action: "design", enabled });
  if (data.designs !== enabled) throw new Error("Preference not confirmed.");
  return data.designs;
}

export async function setReminder(enabled) {
  const { data } = await api({ action: "reminders", enabled });
  if (data.reminders !== enabled) throw Error("Reminder update was not confirmed");
  return enabled;
}
export function reportAppUse(uid) {
  if (!/^mobile_[6-9]\d{9}$/.test(uid || "") || document.hidden) return;
  const key = "mlmlive.wa.active." + uid;
  try {
    const prev = Number(localStorage.getItem(key));
    if (Date.now() >= prev && Date.now() - prev < 3600000) return;
    localStorage.setItem(key, String(Date.now()));
  } catch {
    return;
  }
  api({ action: "activity" }).catch(() => {
    try {
      localStorage.removeItem(key);
    } catch {}
  });
}
