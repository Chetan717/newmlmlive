// Later rules override the fields they set. A template type and a subtype can both match.
function getRecipientPosition(template, side) {
  const position = { nameX: side(35, 127), cityX: side(98, 188), nameY: 96, cityY: 112 };

  if (template.isRank) Object.assign(position, { nameX: side(6, 151), cityX: side(35, 185) });
  if (template.isRank_B) Object.assign(position, {
    nameX: side(4, 145), cityX: side(35, 180), nameY: 102.7, cityY: 113.7,
  });
  if (template.isBonanza) Object.assign(position, {
    nameX: side(4, 156), cityX: side(40, 190), nameY: 97, cityY: 112,
  });
  if (template.isWelcome) Object.assign(position, {
    nameX: side(6, 151), cityX: side(35, 185), nameY: 106, cityY: side(124, 126),
  });
  if (template.isClosing) Object.assign(position, { nameX: side(6, 151), cityX: side(35, 185) });
  if (template.isAchievement) Object.assign(position, { nameX: 77, cityX: 110, nameY: 97, cityY: 113 });
  if (template.isAnyversary) Object.assign(position, {
    nameX: side(7, 138), cityX: side(45, 180), nameY: 155, cityY: 176,
  });
  if (template.isIncome) Object.assign(position, { nameX: side(25, 125), cityX: side(65, 165) });
  if (template.isCapping) Object.assign(position, {
    nameX: side(24, 162), cityX: side(35, 185), nameY: 101, cityY: 111,
  });

  return position;
}

const CAPPING_AMOUNT_X = { 6: 163, 7: 158, 8: 138, 9: 141, 10: 141 };
const STANDARD_AMOUNT_X = { 6: 165, 7: 160, 8: 140, 9: 143, 10: 143 };
const RANK_B_LEFT_AMOUNT_X = { 7: 17, 9: 5, 10: 5 };

function getAmountLayout(template, isRight, length) {
  const spacing = length === 6 ? 1.5 : 0;
  if (template.isCapping) {
    return { startX: isRight ? (CAPPING_AMOUNT_X[length] ?? 179) : 10, y: 247, digitHeight: 36, spacing };
  }
  if (template.isIncome) return { startX: isRight ? 20 : 135, y: 132, digitHeight: 26, spacing };
  if (template.isClosing) return { startX: isRight ? 30 : 175, y: 132, digitHeight: 28, spacing };

  const leftX = template.isRank_B ? (RANK_B_LEFT_AMOUNT_X[length] ?? 22) : 1.5;
  const compactRank = template.isRank_B && length !== 10;
  return {
    startX: isRight ? (STANDARD_AMOUNT_X[length] ?? 181) : leftX,
    y: compactRank ? 236.5 : 250,
    digitHeight: compactRank ? 29 : 32,
    spacing,
  };
}

const LABEL_STYLE = {
  fontFamily: "Montserrat",
  fontStyle: "1000",
  fill: "white",
  letterSpacing: 0,
  align: "center",
  verticalAlign: "center",
};

const RECIPIENT_STYLE = {
  ...LABEL_STYLE,
  height: 5,
  letterSpacing: 0.1,
  verticalAlign: "middle",
};

// side(right, left) follows the selected graphic's position.
export function getArtworkLayout(template, isRight, amountLength, fontSize) {
  const side = (right, left) => (isRight ? right : left);
  const { nameX, nameY, cityX, cityY } = getRecipientPosition(template, side);
  const isGeneral = template.isSubGeneralType || template.isSubGeneralType2;
  const showProfile = template.isMotivational || template.isSubGeneralType;

  return {
    showRecipient: !template.isAchievementB && !template.isMeeting && !isGeneral && !template.isMlmToday,
    showProfile,
    showRankImage: !template.isAchievementB && !showProfile && !template.isSubGeneralType2 && !template.isAchievement,
    showSticker: !template.isAchievementB && !template.isMeeting && !isGeneral,
    showAmount: !template.isAchievementB && !isGeneral && !template.isAnyversary && !template.isBonanza &&
      !template.isWelcome && !template.isMeeting && !template.isTraining,

    recipientName: {
      ...RECIPIENT_STYLE, x: nameX, y: nameY,
      width: template.isCapping ? 130 : template.isAnyversary ? 175 : 165,
      fontSize: fontSize(template.isAnyversary ? 8 : 9.5),
    },
    recipientCity: {
      ...RECIPIENT_STYLE, x: cityX, y: cityY, width: 100, fontSize: fontSize(7), fontStyle: "bold",
    },
    profile: template.isMotivational
      ? { x: side(180, 0), y: 34, width: 175, height: 230 }
      : { x: side(190, -10), y: 56, width: 175, height: 230 },

    thankYouBadge: { x: 190, y: 38, width: 100, height: 40 },
    closingBadge: { x: side(15, 162.5), y: 165, width: 135, height: 33 },
    welcomeLogo: { x: side(70, 180), y: 178, width: 60, height: 60 },
    rankBadge: template.isRank_B
      ? { x: side(4, 146), y: 148, width: 170, height: 55 }
      : { x: side(12, 145), y: 134, width: 170, height: 55 },
    tripDetails: { x: side(-25, 132), y: 198, width: 215, height: 11.3 },
    tripBadge: template.isRank_B
      ? { x: side(105, 132), y: 193, width: 83, height: 83 }
      : { x: side(51, 130), y: 180, width: 120, height: 70 },
    bonanza: { x: side(100, 170), y: side(210, 200), width: 70, height: 70 },
    bonanzaFamily: { x: side(135, 235), y: side(230, 220), width: 30, height: 30 },
    training: { x: side(10, 155), y: 115, width: 150, height: 100 },
    meeting: { x: side(10, 155), y: 62, width: 150, height: 90 },
    trainingDate: { ...LABEL_STYLE, x: side(178, 8), y: 231, width: 150, height: 30, fontSize: fontSize(12) },
    incomePeriod: {
      ...LABEL_STYLE, x: side(60, 135), y: side(215, 225), width: 130, height: 30, fontSize: fontSize(18),
    },
    achievementName: { ...LABEL_STYLE, x: 110, y: 232, width: 130, height: 30, fontSize: fontSize(18), fill: "gold" },
    achievementFeatures: [
      { rotation: -10, x: 10, y: 120, width: 40, height: 40 },
      { rotation: 10, x: 265, y: 115, width: 40, height: 40 },
      { rotation: 10, x: 265, y: 175, width: 40, height: 40 },
    ],
    achievementGroup: { x: 76, y: 120, width: 200, height: 100 },
    achievementImage: { width: 165, height: 90 },
    achievementFrame: { x: -2, y: -2, width: 182, height: 110 },
    amount: getAmountLayout(template, isRight, amountLength),
  };
}

// Prioritize the selected slot, then match by URL for legacy URL-only profiles.
export function selectedLogoSize(url, index, sources, getLink) {
  if (!url) return "rectangle";
  for (const source of sources) {
    if (!source) continue;
    const entries = Array.isArray(source) ? source : [source];
    for (const entry of [entries[index], ...entries]) {
      const size = String(entry?.size || "").trim().toLowerCase();
      if ((size === "square" || size === "rectangle") && getLink(entry) === url) return size;
    }
  }
  return "rectangle";
}

// The two array slots are intentional, even if both point to the same file.
// Use the same priority for the link and size, regardless of profile order.
export function getHeaderLogoSlots({ catalog, profile, company }, getCompanyLogoUrl) {
  const sources = [catalog, profile, company?.logos];
  const getLink = entry => getCompanyLogoUrl({ logos: entry });
  return [0, 1].map(index => {
    let url = "";
    for (const source of sources) {
      const entry = Array.isArray(source) ? source[index] : index === 0 ? source : null;
      if (entry) url = getLink(entry);
      if (url) break;
    }
    if (!url && index === 0) url = getCompanyLogoUrl(company);
    return { url, size: selectedLogoSize(url, index, sources, getLink) };
  });
}

// Original 320-unit layout. Source pixel dimensions do not override the label.
export function originalLogoBox(right, size) {
  if (size === "square") return { x: right ? 292 : 1, y: 2, width: 25, height: 25 };
  return { x: right ? 268 : 1, y: 2, width: 50, height: 23 };
}

// The picker and canvas share the same highlights. No frame asset is needed.
const goldStops = [
  [0, "#A15B06"], [.12, "#EDAE20"], [.21, "#FFF7AD"], [.30, "#FFDA53"],
  [.47, "#AB6308"], [.60, "#F3B41C"], [.73, "#FFF8BB"], [.83, "#FFCF40"], [1, "#A25A04"],
];
const goldBorder = {
  label: "White with gold border",
  preview: `linear-gradient(150deg, ${goldStops.map(([at, color]) => `${color} ${at * 100}%`).join(", ")})`,
  stops: goldStops.flat(),
};
const blackBorder = { label: "White with black border", preview: "#000000" };

export function getUplineBorder(type) {
  return type === "Rank_Promotion_B" || type === "Bonanza_Premium" ? blackBorder : goldBorder;
}

// Ordinary posters center the loaded portraits. Guru posters reserve frames for pending URLs.
export function getUplineSlots(images, urls, isGuru, stageWidth) {
  if (!isGuru) {
    const loaded = images.filter(Boolean);
    const size = urls.length <= 8 ? 25 : urls.length <= 12 ? 19 : 15;
    const startX = (stageWidth - loaded.length * size) / 2 + (loaded.length === 7 ? -10 : 0);
    return loaded.map((image, index) => ({
      key: index, image, x: startX + index * size, y: 2, size, padding: size / 150,
    }));
  }

  const portraits = images.filter((_, index) => urls?.[index]).slice(0, 15);
  const columns = portraits.length <= 8 ? 4 : 5;
  const size = portraits.length <= 8 ? 62 : 52;
  const startY = portraits.length <= 4 ? 80 : 40;
  const columnGap = 6;
  const rowGap = 4;
  return portraits.map((image, index) => {
    const row = Math.floor(index / columns);
    const column = index % columns;
    const rowCount = Math.min(columns, portraits.length - row * columns);
    const rowWidth = rowCount * size + (rowCount - 1) * columnGap;
    return {
      key: `guru-top-upline-${row}-${column}`,
      image,
      x: (stageWidth - rowWidth) / 2 + column * (size + columnGap),
      y: startY + row * (size + rowGap),
      size,
      padding: size / 150,
    };
  }).filter(slot => slot.image);
}
