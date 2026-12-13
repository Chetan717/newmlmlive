import { fetchGeneralMasterCatalog } from "./templateCdnService";
import { annotateSubtypeAddedAt } from "../../../../utils/subtypeAddedAt.js";

let templatesByType = new Map();
let loadedSource = "unavailable";
let loadPromise = null;
let loadedPayload = null;
let lastChecked = 0;
let loadedCount = 0;

function buildIndex(payload) {
  const next = new Map();

  for (const [id, data] of Object.entries(payload?.data || {})) {
    if (
      data?.MainType !== "General" ||
      data?.Active !== true ||
      data?.Launched !== true ||
      !data?.SelectType
    ) {
      continue;
    }

    const normalized = {
      id,
      image: data.Showcase_url || "",
      company: data.Company,
      Subtype: data.Subtype,
      type: data.SelectType,
      ShowCaseForm: data.ShowCaseForm,
      serial: data.serial,
      MainType: data.MainType,
      templateAccess: data?.templateAccess === "premium" ? "premium" : "free",
      ...(Array.isArray(data?.achievementEntries) ? { achievementEntries: data.achievementEntries } : {}),
    GraphicsLink: Array.isArray(data.GraphicsLink) ? data.GraphicsLink : [],
      createdAt: data.createdAt,
      subtypeAddedAt: data.subtypeAddedAt,
    };

    const existing = next.get(data.SelectType);
    if (existing) existing.push(normalized);
    else next.set(data.SelectType, [normalized]);
  }

  for (const [type, templates] of next) {
    templates.sort((a, b) => Number(a.serial || 0) - Number(b.serial || 0));
    next.set(type, annotateSubtypeAddedAt(templates, {}, { complete: true }));
  }

  templatesByType = next;
}

export async function loadGeneralTemplateIndex({ force = false } = {}) {
  if (loadPromise) return loadPromise;
  if (!force && loadedSource === "cdn" && Date.now() - lastChecked < 1000) {
    return { source: loadedSource, count: loadedCount };
  }

  loadPromise = (async () => {
    const cdnPayload = await fetchGeneralMasterCatalog();
    if (cdnPayload?.data && typeof cdnPayload.data === "object") {
      // Revalidate on explicit searches. A memory hit keeps the same object
      // identity, so it does not require rebuilding a multi-MB index.
      if (loadedSource !== "cdn" || cdnPayload !== loadedPayload) {
        buildIndex(cdnPayload);
        loadedPayload = cdnPayload;
        loadedCount = Number(cdnPayload.meta?.count ?? Object.keys(cdnPayload.data).length);
      }
      loadedSource = "cdn";
      lastChecked = Date.now();
      return {
        source: loadedSource,
        count: loadedCount,
      };
    }

    // Keep any last successfully-loaded CDN index in memory. Callers that have
    // never loaded it can use their Firestore emergency fallback.
    if (!templatesByType.size) loadedSource = "unavailable";
    return { source: loadedSource, count: 0, unavailable: true };
  })();

  try {
    return await loadPromise;
  } finally {
    loadPromise = null;
  }
}

export function getGeneralTemplateIndexSource() {
  return loadedSource;
}

export function getGeneralTemplatesForHome(type, pageSize) {
  return (templatesByType.get(type) || []).slice(0, pageSize);
}

export function getAllGeneralTemplates(type) {
  return templatesByType.get(type) || [];
}

export function getGeneralTemplatesPage(type, pageSize, lastSerial = null) {
  const templates = templatesByType.get(type) || [];
  let startIndex = 0;

  if (lastSerial !== null) {
    startIndex = templates.findIndex(
      (template) => Number(template.serial || 0) > Number(lastSerial || 0),
    );
    if (startIndex === -1) {
      return { templates: [], hasMore: false, lastSerial: null };
    }
  }

  const page = templates.slice(startIndex, startIndex + pageSize);
  const last = page[page.length - 1];
  return {
    templates: page,
    hasMore: startIndex + pageSize < templates.length,
    lastSerial: last ? Number(last.serial || 0) : null,
  };
}
