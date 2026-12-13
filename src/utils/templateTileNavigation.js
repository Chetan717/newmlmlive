import { hasMlmProfileInStorage } from "./companyStorage.js";
import { graphicLinks, rememberTile, videoSource } from "./designFlow.js";
import { rememberEditorBackTarget } from "./editorNavigation.js";
import { getEditorGraphicSelectionKey, storeEditorTemplateSeed } from "./editorTemplateSelection.js";
import { isEverydayMomentType } from "./everydayMoments.js";

// Gallery routing is independent of whether the editor needs a sales form.
const directTypes = new Set([
  "Motivational", "Festival", "Latest_update", "ThankYou_Birthday_Anniversary",
]);

export function skipsDesignGallery(type) {
  return isEverydayMomentType(type) || directTypes.has(type);
}

function seedDirectSelection(item, selection, companyId) {
  const graphics = graphicLinks(item);
  const chosen = (selection.selectedGraphicKey && graphics.find(graphic =>
    getEditorGraphicSelectionKey(graphic, selection.id) === selection.selectedGraphicKey
  )) || graphics.find(graphic => !videoSource(graphic)) || graphics[0];

  // An empty Home card clears the previous seed. The editor will load by type/id.
  const seed = storeEditorTemplateSeed({
    template: { ...item, ...selection, GraphicsLink: graphics },
    selectedGraphic: chosen,
    companyId,
    maxItems: graphics.length,
  });
  return {
    ...selection,
    selectedGraphicKey: seed?.selectedGraphicKey || selection.selectedGraphicKey || "",
    suggestionImage: chosen?.suggestionImage || "",
  };
}

export function openTemplateTile({
  item, selection, companyId, setSelType, navigate, onMissingProfile,
}) {
  const ready = hasMlmProfileInStorage();
  const direct = skipsDesignGallery(selection.type);
  const next = ready && direct ? seedDirectSelection(item, selection, companyId) : selection;
  try {
    localStorage.setItem("selType", JSON.stringify(next));
  } catch {
    // The editor reads selType on mount. Never open an earlier selection.
    window.alert("Could not save your selection. Check device storage and try again.");
    return;
  }
  setSelType(next);
  if (!ready) {
    if (onMissingProfile) onMissingProfile(next);
    else navigate("/mlmprofile");
    return;
  }
  if (!direct) {
    rememberTile(item, next, companyId);
    navigate("/mlmform");
    return;
  }
  rememberEditorBackTarget("/", next);
  navigate("/editor", { state: { editorBackTarget: "/" } });
}
