import { isDirectEditorTemplate } from "./editorNavigation.js";
import { isBonanzaFlowType } from "./templateTypeConfig.js";

export const EDIT_DESIGN = "mlmlive:edit-poster";
const text = value => String(value ?? "").trim();
export const videoSource = g => g?.backgroundVideoUrl || g?.videoUrl || "";
export const graphicLinks = tile => (Array.isArray(tile?.GraphicsLink) ? tile.GraphicsLink : [])
  .filter(g => g && (text(g.url) || text(videoSource(g)) ||
    ((tile?.type || tile?.SelectType) === "Rank_Promotion_B" &&
      (text(g.reelBackgroundUrl) || text(g.reelBackgroundVideoUrl)))));

let recentTile;
export function rememberTile(tile, selection, companyId) {
  recentTile = { tile: { ...tile, ...selection }, companyId: companyId || tile?.Company || tile?.company || "", at:Date.now() };
}
export function matchesTile(tile, selection, companyId) {
  const owner = tile?.Company || tile?.company;
  return !!selection?.id && text(tile?.id) === text(selection.id)
    && text(tile?.type || tile?.SelectType) === text(selection.type)
    && (!selection.MainType || !tile.MainType || selection.MainType === tile.MainType)
    && (!owner || tile.MainType === "General" || text(owner) === text(companyId));
}
export function rememberedTile(selection, companyId) {
  if (!recentTile || Date.now() - recentTile.at > 300000 ||
      (recentTile.companyId && recentTile.companyId !== companyId)) return null;
  return matchesTile(recentTile.tile, selection, companyId) && graphicLinks(recentTile.tile).length
    ? recentTile.tile : null;
}

export const profileOnly = type => isDirectEditorTemplate(type);
export const needsAmount = ({type,Subtype}) => !profileOnly(type) && !isBonanzaFlowType(type)
  && !["Achievements_B","Achievements","Training","Income","Anniversary_Birthday","Meeting","General_Meeting"].includes(type)
  && Subtype !== "WELCOME";

export const validAmount = value => /^\d+(?:\.\d+)?$/.test(text(value));
export const validPhone = value => /^\d{10}$/.test(text(value));

export function initialDetails(tile, profile, graphic) {
  const digits = text(profile?.mobile).replace(/\D/g, "");
  const contact = {
    name:profile?.fullName || "",
    role:profile?.designation || "",
    mobile:digits.replace(/^91(?=\d{10}$)/,""),
  };
  const filter = text(graphic?.Filter);
  return {
    form: {tab:"team", achiever:{}, promoter:null}, contact,
    meeting: {hostMode:filter === "false" ? "none" : "add"},
    closing: ["SP","PV","BV","SI"].includes(filter) ? filter : "SP",
    achievement: null, income: null, dates: [],
  };
}

// The editor can keep an incomplete draft. Check the real values (never
// rendered placeholder labels or sample portraits) only for a download.
export function detailErrors(tile, details, hasProfileImage, showMobile) {
  const {type} = tile;
  const {form, meeting, income, achievement, contact} = details || {};
  const a = form?.achiever;
  const errors = {};
  const requireContact = (person, existingPhoto, mobileRequired) => {
    if (!text(person?.name)) errors.promoterName = "Enter your name";
    if (!text(person?.role)) errors.promoterRole = "Enter your designation";
    if (mobileRequired && !validPhone(person?.mobile)) errors.promoterMobile = "Enter a 10-digit number";
    if (!person?.image && !existingPhoto) errors.promoterImage = "Add your photo";
  };

  if (profileOnly(type)) {
    requireContact(contact, hasProfileImage, showMobile);
    return errors;
  }
  if (type === "Meeting" || type === "General_Meeting") {
    if (!text(meeting?.teamName)) errors.teamName = "Enter the team name";
    if (!text(meeting?.date)) errors.date = "Select a date";
    if (!text(meeting?.time)) errors.time = "Select a time";
    if (meeting?.meetingMode === "offline") {
      if (!text(meeting.address1)) errors.address1 = "Enter address line 1";
      if (!text(meeting.address2)) errors.address2 = "Enter address line 2";
    } else if (["meet","zoom"].includes(meeting?.platformType || "zoom")) {
      if (!text(meeting?.meetingId)) errors.meetingId = "Enter the meeting ID";
      if (!text(meeting?.meetingPassword)) errors.meetingPassword = "Enter the meeting password";
    } else if (!text(meeting?.platformInput)) errors.platformInput = "Enter a link or username";
    if (!text(meeting?.chiefName)) errors.chiefName = "Enter the chief guest name";
    if (!text(meeting?.chiefDesignation)) errors.chiefDesignation = "Choose a designation";
    if (!text(meeting?.chiefImage)) errors.chiefImage = "Add the chief guest photo";
    return errors;
  }
  if (!text(a?.name)) errors.achieverName = "Enter a name";
  if (!text(a?.city)) errors.achieverCity = "Enter a city or team";
  if (type !== "Achievements" && !a?.image) errors.achieverImage = "Add a photo";
  if (needsAmount(tile) && !validAmount(a?.amount)) errors.achieverAmount = "Enter an amount";
  if (type === "Training" && !text(form?.selectedDate)) errors.date = "Select a training date";
  if (type === "Achievements") {
    if (!text(achievement?.mainImage)) errors.mainImage = "Upload an achievement image";
    if (!text(achievement?.name)) errors.name = "Enter the achievement name";
    if (!validAmount(achievement?.price)) errors.price = "Enter a price or level";
  }
  if (type === "Achievements_B" && (form?.awardTemplateId !== tile.id ||
      !text(form?.award?.nameDesignUrl) || !text(form?.award?.achievementDesignUrl))) {
    errors.award = "Select an achievement";
  }
  if (type === "Income") {
    if (!validAmount(income?.amount)) errors.amount = "Enter the income amount";
    if (!text(income?.noOfDay)) errors.noOfDay = "Enter the number of days";
  }
  if (form?.tab === "self") requireContact(form.promoter, false, true);
  return errors;
}

export function canDownloadDetails(tile, details, hasProfileImage, showMobile) {
  return !!details && !Object.keys(detailErrors(tile, details, hasProfileImage, showMobile)).length;
}

export function normalizeCompanyDesignations(company) {
  const source =
    [
      company?.profile,
      company?.designation,
      company?.designations,
      company?.ranks,
    ].find(Array.isArray) || [];

  return source
    .map((item) => {
      if (typeof item === "string") {
        const name = item.trim();
        return name
          ? { name, image: "", profilename: name, profileimage: "" }
          : null;
      }

      const name = String(
        item?.profilename ||
          item?.name ||
          item?.designation ||
          item?.rankName ||
          "",
      ).trim();
      const image = String(
        item?.profileimage || item?.image || item?.rankImage || "",
      ).trim();

      return name
        ? { ...item, name, image, profilename: name, profileimage: image }
        : null;
    })
    .filter(Boolean);
}
