import { contain } from "../../../utils/achievementB.mjs";

// The supplied artwork is 2048 px square. Konva uses a 320-unit stage.
const STAGE = 320;
const toStage = pixels => pixels * STAGE / 2048;

export function premiumLogoBox(image, right) {
  const inset = toStage(50);
  const height = toStage(196);
  const width = Math.min(toStage(332), height * (image?.width || 1) / (image?.height || 1));
  return contain(image, {
    x: right ? STAGE - inset - width : inset,
    y: toStage(54),
    width,
    height,
  });
}

export function premiumUplineSlots(images) {
  const loaded = images.filter(Boolean);
  if (!loaded.length) return [];

  // Six faces span x=447..1559 in the reference. Keep both logo margins
  // clear when the profile contains more than six portraits.
  const gapRatio = 24 / 165;
  const size = Math.min(toStage(165), toStage(1154) / (loaded.length + gapRatio * (loaded.length - 1)));
  const step = size * (1 + gapRatio);
  const center = loaded.length === 6 ? toStage(1003) : STAGE / 2;
  const start = center - ((loaded.length - 1) * step + size) / 2;
  return loaded.map((image, index) => ({
    key: index,
    image,
    x: start + index * step,
    y: toStage(157) - size / 2,
    size,
    // Keep a fine black rim inside the existing portrait diameter.
    padding: size / 150,
  }));
}

export function premiumLayout(right, plate, footer) {
  const edge = width => right ? STAGE - width : 0;
  const footerHeight = footer?.width ? STAGE * footer.height / footer.width : 32;
  const footerY = STAGE - footerHeight;
  const plateWidth = 158;
  const plateHeight = plate?.width ? plateWidth * plate.height / plate.width : 44;
  const plateY = footerY - plateHeight;
  const plateX = edge(plateWidth);
  const portraitY = toStage(338);
  return {
    footer: { x: 0, y: footerY, width: STAGE, height: footerHeight },
    plate: { x: plateX, y: plateY, width: plateWidth, height: plateHeight },
    achiever: { x: edge(157), y: portraitY, width: 157, height: plateY + plateHeight * 0.36 - portraitY },
    promoter: { x: right ? 0 : 240, y: 218, width: 80, height: 102 },
    plateTextX: plateX + (right ? 19 : 4),
    promoterTextX: right ? 80 : 105,
    phoneTextX: right ? 231 : 27,
  };
}

export function premiumPortrait(image, box, flipped) {
  // Keep the full head and the base of the cutout. For a wider upload, trim
  // at most 12% from either side so a square photo does not sit too low.
  const width = Math.min(image.width, Math.max(image.width * 0.76, image.height * box.width / box.height));
  const crop = { x: (image.width - width) / 2, y: 0, width, height: image.height };
  const fitted = contain(crop, box, true);
  return { ...fitted, crop, scaleX: flipped ? -1 : 1, offsetX: flipped ? fitted.width : 0 };
}

let measuringContext;
export function fitLine(value, width, height, size, style, family) {
  const text = String(value ?? "").replace(/\s+/gu, " ").trim();
  const context = measuringContext ??= document.createElement("canvas").getContext("2d");
  const maxSize = Math.min(size, height * 0.88);
  context.font = style + " " + maxSize + "px " + family;
  const measured = context.measureText(text).width;
  // Konva truncates a no-wrap line when the browser rounds small font
  // metrics. Scale the whole measured line uniformly, keeping its centre
  // and final box unchanged. Always reset the scale for a shorter edit.
  const scale = Math.min(1, (width - 2) / Math.max(1, measured));
  return {
    text, fontSize: maxSize, scaleX: scale, scaleY: scale,
    width: width / scale, height: height / scale,
  };
}
