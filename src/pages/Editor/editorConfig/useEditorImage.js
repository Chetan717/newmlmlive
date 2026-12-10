import useImage from "use-image";
import twoDayBadge from "../sociallogo/2d1n.webp";
import threeDayBadge from "../sociallogo/3d2n.webp";
import fourDayBadge from "../sociallogo/4d3n.webp";
import familyBadge from "../sociallogo/family.webp";

export function useEditorImage(source) {
  return useImage(source, "anonymous");
}

const bonanzaBadges = new Map([
  ["1 Night/2 Day", twoDayBadge],
  ["2 Night/3 Day", threeDayBadge],
  ["3 Night/4 Day", fourDayBadge],
]);

export function getTemplateBadgeSources(selected, form, isAchievement) {
  const stickerField = isAchievement ? "nameImageUrl" : "bannerId";
  const frameField = isAchievement ? "bannerId" : "nameImageUrl";
  return {
    sticker: `${selected?.[stickerField] || ""}`,
    frame: `${selected?.[frameField] || ""}`,
    bonanza: bonanzaBadges.get(form?.bonanzaDays) ?? "",
    family: form?.bonanzaForWhom === "FAMILY" ? familyBadge : null,
  };
}
