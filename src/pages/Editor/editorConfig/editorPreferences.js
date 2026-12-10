// Storage keys are shared with the MLMLIVE forms that populate the editor.
export const EDITOR_STORAGE = {
  local: {
    form: "mlmform",
    achievement: "achieve_form",
    income: "income_form",
    meeting: "Meeting",
    designation: "SelectedDesignation",
    template: "selType",
    closeFilter: "close_filter",
    showTopupline: "showTopuplineImages",
    showLogo: "showCompanyLogo",
    showMobile: "showMobileNumber",
  },
  session: {
    profile: "mlmProfile",
    previewTemplate: "editorTemplateSeed",
  },
};

export const EDITOR_DEFAULTS = {
  closeFilter: "SP",
  showSocial: "no",
  showTopupline: "yes",
  showLogo: "yes",
  showMobile: "yes",
};

export const readStoredJson = (storageType, key) => {
  if (typeof window === "undefined") return null;

  try {
    const storage =
      storageType === "session" ? window.sessionStorage : window.localStorage;
    const raw = storage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

// A supplied graphic takes priority over the first usable item in the preview seed.
export function getPreviewGraphic(previewSelectedGraphic) {
  if (previewSelectedGraphic) return previewSelectedGraphic;
  const seed = readStoredJson("session", EDITOR_STORAGE.session.previewTemplate);
  const graphic = Array.isArray(seed?.items)
    ? seed.items.find(
      (item) =>
        item && (item.url || item.backgroundVideoUrl || item.videoUrl),
    )
    : null;
  if (!graphic) return null;

  return {
    ...graphic,
    _template: {
      id: seed?.templateId || "",
      templateAccess: seed?.templateAccess,
      serial: seed?.serial || 0,
      MainType: seed?.templateMainType || seed?.mainType || "",
      SelectType: seed?.templateType || seed?.type || "",
      type: seed?.templateType || seed?.type || "",
      Subtype: seed?.templateSubType || seed?.subType || "",
    },
  };
}

export function getInitialForm(previewOnly, previewValue, key) {
  if (previewOnly && previewValue !== undefined) return previewValue;
  return readStoredJson("local", key);
}

export function restoreStoredForm(previewOnly, previewValue, key, setForm) {
  if (previewOnly && previewValue !== undefined) return;
  try {
    const raw = localStorage.getItem(key);
    if (raw) setForm(JSON.parse(raw));
  } catch {
    // Keep the current form when storage is unavailable or contains incomplete JSON.
  }
}

export function readDesignation() {
  try {
    const raw = localStorage.getItem(EDITOR_STORAGE.local.designation);
    if (!raw) return null;
    const entry = JSON.parse(raw);
    if (!(entry?.name || entry?.profilename || entry?.image || entry?.profileimage)) return null;
    return {
      name: entry.name || entry.profilename || "",
      image: entry.image || entry.profileimage || "",
      profilename: entry.profilename || entry.name || "",
      profileimage: entry.profileimage || entry.image || "",
    };
  } catch {
    return null;
  }
}

export function readCloseFilter() {
  try {
    return localStorage.getItem(EDITOR_STORAGE.local.closeFilter) || EDITOR_DEFAULTS.closeFilter;
  } catch {
    return EDITOR_DEFAULTS.closeFilter;
  }
}

export function readSelectedTemplate() {
  try {
    return JSON.parse(localStorage.getItem(EDITOR_STORAGE.local.template)) || {};
  } catch {
    return {};
  }
}

const SOCIAL_NETWORKS = ["Youtube", "Instagram", "Facebook", "X"];

export function getEditorSocials(mlmProfile) {
  const SocialURLs = mlmProfile?.socials || {};
  const channels = SOCIAL_NETWORKS.filter((name) => SocialURLs[name]);
  return {
    SocialURLs,
    socialText: channels.length ? SocialURLs[channels[0]] : "",
    availableSocials: channels.map((name) => name.toLowerCase()),
  };
}

export function getTopuplineURLs(showTopupline, mlmForm, mlmProfile) {
  if (showTopupline === "no") return [];
  if (mlmForm?.topuplineURLs?.length) return mlmForm.topuplineURLs;
  return mlmProfile?.topuplineURLs || [];
}

export function getPromoterContact(mlmForm, mlmProfile) {
  const promoter = mlmForm?.promoter;
  if (promoter?.name) return { profileName: promoter.name, profileMobile: promoter.mobile };
  return { profileName: mlmProfile?.fullName || "", profileMobile: mlmProfile?.mobile || "" };
}

export function getPromoterDesignation(isThankyouRank, savedDesignation, mlmForm, mlmProfile) {
  if (isThankyouRank && savedDesignation?.name) return savedDesignation.name;
  return mlmForm?.promoter?.name ? mlmForm.promoter.role : mlmProfile?.designation;
}

const formatAmount = (value) => {
  const cleaned = String(value)
    .replace(/₹/g, "")
    .replace(/\/-\s*$/, "")
    .replace(/,/g, "")
    .trim();

  const numeric = Number(cleaned);

  if (!Number.isFinite(numeric)) {
    return cleaned;
  }

  return numeric.toLocaleString("en-IN");
};

export function getEditorAmount({ isIncome, isAchievement, isClosing, incomeFormData, achievementForm, mlmForm }) {
  let formamount;
  if (isIncome) formamount = incomeFormData?.amount;
  else if (isAchievement) formamount = achievementForm?.price;
  else formamount = mlmForm?.achiever?.amount || "";

  if (formamount == null || String(formamount).trim() === "") {
    return { amountBaseText: "", amountText: "" };
  }
  const formatted = formatAmount(formamount);
  const amountBaseText = isClosing ? formatted : `₹${formatted}`;
  return { amountBaseText, amountText: amountBaseText ? `${amountBaseText}/-` : "" };
}
