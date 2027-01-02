import {
  isBonanzaFlowType,
  isRankPromotionType,
  RANK_PROMOTION_TYPES,
} from "../../../utils/templateTypeConfig.js";

export const GENERAL_SELECT_TYPES = [
  { name: "Motivational", value: "Motivational" },
  { name: "Thank You Rank", value: "ThankYou_Banner_B" },
  {
    name: "Thank You (Birthday & Anniversary)",
    value: "ThankYou_Birthday_Anniversary",
  },
];
export const GENERAL_SELECT_TYPES2 = [
  { name: "Good_Morning", value: "Good_Morning" },
  { name: "Attitude", value: "ATTITUDE" },
  { name: "Sports", value: "SPORTS" },
  { name: "Good Thoughts", value: "GOOD_THOUGHTS" },
  { name: "Motivation", value: "MOTIVATION" }, // Separate from Motivational
  { name: "Provers", value: "PROVERS" },
  { name: "Navratri Special", value: "Navratri_Special" },
  { name: "Sport", value: "Sport" },
  { name: "Daily_Life", value: "Daily_Life" },
  { name: "Health_Tips", value: "Health_Tips" },
  { name: "Greeting & Wishes", value: "Greeting_Wishes" },
  { name: "Devotional_Spiritual", value: "Devotional_Spiritual" },
  { name: "Leader_Quotes", value: "Leader_Quotes" },
  { name: "Festival", value: "Festival" },
  { name: "Trending", value: "Trending" },
  { name: "Today_Trending", value: "Today_Trending" },
  { name: "Product", value: "Product" },
  { name: "Latest Update", value: "Latest_update" },
];

const NO_FOOTER_TYPES = new Set([
  ...RANK_PROMOTION_TYPES,
  "Bonanza",
  "Bonanza_Premium",
  "Domestic_Trip",
  "Welcome_Closing",
  "Achievements",
  "Anniversary_Birthday",
  "Income",
  "Meeting",
  "General_Meeting",
  "ThankYou_Birthday_Anniversary",
  "Capping",
  "Training",
]);

// Firestore template ID supplied by the user for the Target Raftaar poster.
export const TARGET_RAFTAAR_TEMPLATE_ID = "wWf1JKLgtdOul7S5U1Cf";

const TARGET_RAFTAAR = "Target Raftaar";
const SKY_CRUISE_TARGET = "SKY CRUISE TARGET";

function readSubtype(selection) {
  const value = selection?.Subtype ?? selection?.SubType ??
    selection?.subType ?? selection?.subtype ?? selection?.templateSubType;
  return typeof value === "string" ? value.trim() : "";
}

function templateType(selection) {
  return selection?.SelectType || selection?.templateType || selection?.type;
}

// Both posters use the same layout. Keep their subtype names distinct.
function getTargetSubtype(selection, type = templateType(selection)) {
  if (selection?.id === TARGET_RAFTAAR_TEMPLATE_ID ||
      selection?.templateId === TARGET_RAFTAAR_TEMPLATE_ID) return TARGET_RAFTAAR;

  const value = readSubtype(selection);
  if (/^targetrafta+r$/.test(value.toLowerCase().replace(/[^a-z]/g, ""))) return TARGET_RAFTAAR;
  if ((!type || type === "Today_Trending") && /^sky[\s_-]*cruise[\s_-]*target$/i.test(value)) {
    return SKY_CRUISE_TARGET;
  }
  return null;
}

export function isTargetRaftaarTemplate(selection) {
  return getTargetSubtype(selection) === TARGET_RAFTAAR;
}

export function resolveTemplateSelection(stored, graphic) {
  const metadata = graphic?._template;
  // A graphic's own type may describe the media, so prefer its template's category.
  const type = templateType(metadata) || graphic?.SelectType || graphic?.templateType || templateType(stored);
  const fromTemplate = getTargetSubtype(metadata, type);
  const target = fromTemplate || getTargetSubtype(graphic, type);
  if (target) {
    return {
      ...stored,
      ...(fromTemplate ? metadata : {}),
      type: "Today_Trending",
      Subtype: target,
    };
  }

  // Older graphics may only have a stored selection. Don't carry Sky Cruise
  // over to a different poster when switching designs in the editor.
  const fallback = getTargetSubtype(stored);
  if (!fallback) return stored;
  if (fallback === SKY_CRUISE_TARGET) {
    const subtype = readSubtype(metadata) || readSubtype(graphic);
    if (subtype || (type && type !== "Today_Trending")) {
      return { ...stored, ...metadata, type, Subtype: subtype };
    }
  }
  return { ...stored, type: "Today_Trending", Subtype: fallback };
}

// Add type and subtype checks here. Keep stored labels exact, including spaces.
export function getTemplateSettings(selection) {
  const type = selection?.type;
  const subtype = selection?.Subtype;
  const isTraining = type === "Training";
  const isMotivational = subtype === "TRENDING MOTIVATION";
  const isTrendingMotivation = type === "Motivational" && isMotivational;
  const isTrendingTarget = Boolean(getTargetSubtype(selection));

  return {
    Template_Type: type,
    isSubGeneralType: GENERAL_SELECT_TYPES.some((item) => item.value === type),
    isSubGeneralType2: GENERAL_SELECT_TYPES2.some((item) => item.value === type),
    isBonanza: isBonanzaFlowType(type),
    isThankyouRank: type === "ThankYou_Banner_B",
    isTraining,
    isMotivational,
    isTrendingMotivation,
    isTrendingTarget,
    isWelcomeClosing: type === "Welcome_Closing",
    isAchievementB: type === "Achievements_B",
    isAchievement: type === "Achievements",
    isWelcome: subtype === "WELCOME",
    isClosing: subtype === "CLOSING",
    isAnyversary: type === "Anniversary_Birthday",
    isProduct: type === "Product",
    isIncome: type === "Income",
    isCapping: type === "Capping",
    isGurupornima: subtype === "TEACHER'S DAY" || subtype === "GURUPURNIMA ",
    isMeeting: type === "Meeting" || type === "General_Meeting",
    isRank_B: type === "Rank_Promotion_B",
    isRank: isRankPromotionType(type) || isTraining,
    isMlmToday: type === "Today_Trending",
    showImageFooter: !NO_FOOTER_TYPES.has(type) && !isTrendingMotivation && !isTrendingTarget,
  };
}

const PROFILE_PHOTO = {
  initial: { left: 0.5, right: 145.5, y: 50, width: 155, height: 240 },
  active: { left: 0.5, right: 164.5, y: 80, width: 155, height: 210 },
};

// Earlier entries take priority when a type and a subtype both match.
const RANK_PHOTOS = [
  { when: "isMeeting",    left: -16, right: 163.5, y: 61.5, width: 170, height: 220 },
  { when: "isCapping",    left: -10, right: 171,   y: 30,   width: 160, height: 200 },
  { when: "isIncome",     left: 15,  right: 210,   y: 60,   width: 105, height: 195 },
  { when: "isAnyversary", left: -10, right: 180,   y: 40,   width: 145, height: 220 },
  { when: "isClosing",    left: -10, right: 171,   y: 30,   width: 160, height: 230 },
  { when: "isWelcome",    left: -10, right: 171,   y: 30,   width: 160, height: 205 },
  { when: "isBonanza",    left: -10, right: 179,   y: 30,   width: 150, height: 200 },
  { when: "isRank",       left: -10, right: 171,   y: 30,   width: 160, height: 200 },
];
const DEFAULT_RANK_PHOTO = { left: 10, right: 200, y: 40, width: 110, height: 190 };

const STICKERS = [
  { when: "isCapping",    left: 0,   right: 168, y: 215, width: 150, height: 32 },
  { when: "isAnyversary", left: -5,  right: 155, y: 193, width: 170, height: 100 },
  { when: "isAchievement",left: 1,   right: 1,   y: 185, width: 110, height: 60 },
  { when: "isClosing",    left: 0,   right: 171, y: 243, width: 150, height: 32 },
  { when: "isWelcome",    left: 0,   right: 171, y: 215, width: 150, height: 32 },
  { when: "isBonanza",    left: -5,  right: 170, y: 190, width: 155, height: 95 },
  { when: "isRank_B",     left: -40, right: 135, y: 215, width: 225, height: 60 },
  { when: "isRank",       left: 0,   right: 171, y: 217, width: 150, height: 32 },
];
const DEFAULT_STICKER = { left: 2, right: 190, y: 218, width: 130, height: 30 };
const INCOME_STICKER = { y: 235, width: 140, height: 40 };
const LARGE_RANK_STICKER_Y = 167;

function imageAttrs(frame, isRight, mirrored) {
  return {
    x: isRight ? frame.right : frame.left,
    y: frame.y,
    width: frame.width,
    height: frame.height,
    scaleX: mirrored ? -1 : 1,
    offsetX: mirrored ? frame.width : 0,
    scaleY: 1,
    offsetY: 0,
  };
}

export function getProfilePhotoAttrs(isRight, phase) {
  return imageAttrs(PROFILE_PHOTO[phase], isRight, false);
}

export function getRankPhotoAttrs(template, isRight) {
  const frame = RANK_PHOTOS.find(({ when }) => template[when]) || DEFAULT_RANK_PHOTO;
  // Bonanza keeps its photo width on Welcome and Closing subtypes.
  if (template.isBonanza && (frame.when === "isWelcome" || frame.when === "isClosing")) {
    const bonanza = RANK_PHOTOS.find(({ when }) => when === "isBonanza");
    return imageAttrs({ ...frame, width: bonanza.width }, isRight, false);
  }
  return imageAttrs(frame, isRight, false);
}

export function getRankBadgeHeight(template, badgeSize) {
  if (template.Template_Type === "Rank_Promotion") {
    if (badgeSize === "big") return 100;
    if (badgeSize === "medium") return 42;
  }
  return 32;
}

export function getStickerAttrs(template, isRight, badgeHeight, badgeSize) {
  let frame = STICKERS.find(({ when }) => template[when]) || DEFAULT_STICKER;
  // Income uses the selected subtype's horizontal placement.
  if (template.isIncome) frame = { ...frame, ...INCOME_STICKER };
  if (template.Template_Type === "Rank_Promotion") {
    const y = frame.when === "isRank" && badgeSize === "big" ? LARGE_RANK_STICKER_Y : frame.y;
    frame = { ...frame, y, height: badgeHeight };
  }
  return imageAttrs(frame, isRight, false);
}
