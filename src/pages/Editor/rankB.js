// Images and videos share a GraphicsLink. Never write these view objects back to the catalog.
import { getEditorGraphicSelectionKey } from "../../utils/editorTemplateSelection.js";

const url = (value) => (typeof value === "string" ? value.trim() : "");

function addView(group, row, format) {
  const key = getEditorGraphicSelectionKey(row);
  const reel = format === "reel";
  const image = url(reel ? row.reelBackgroundUrl : row.url);
  const video = url(reel ? row.reelBackgroundVideoUrl : row.backgroundVideoUrl || row.videoUrl);
  if (!image && !video) return;
  const showcase = url(reel ? row.reelShowcaseUrl : row.suggestionImage) || image;
  const view = {
    ...row,
    url: image,
    suggestionImage: showcase,
    videoUrl: "",
    backgroundVideoUrl: "",
    rankBFormat: format,
    rankBKey: key,
  };
  if (image) group.image.push(view);
  if (video) group.video.push({ ...view, backgroundVideoUrl: video });
}

export function rankBChoices(rows) {
  const choices = { square: { image: [], video: [] }, reel: { image: [], video: [] } };
  for (const row of rows) {
    if (!row || String(row.active).toLowerCase() === "false") continue;
    for (const format of ["square", "reel"]) addView(choices[format], row, format);
  }
  return choices;
}

// Keep the same position, design and access level when switching media if available.
export function chooseRankB(choices, format, media, key) {
  const other = media === "image" ? "video" : "image";
  const options = choices[format];
  const match = (items) => items.find((item) => item.rankBKey === key);
  return match(options[media]) || match(options[other]) || options[media][0] || options[other][0] || null;
}

export function rankBFooters(row) {
  if (row?.rankBFormat === "reel") return ["original", "company"];
  return url(row?.mute_footer) ? ["profile", "original", "company"] : ["original"];
}

export function footerInk(value, fallback = "#111") {
  const color = url(value).toLowerCase();
  if (["black", "#000", "#000000"].includes(color)) return "#000";
  if (["white", "#fff", "#ffffff"].includes(color)) return "#fff";
  return fallback;
}

export const SLIDE_MS = 3500;

// Keep each card at its actual ratio. Pairs occupy a single row together.
// Last rows stay thumbnail-sized even if there is only one design.
export function galleryRows(items, width, large = false, viewportHeight = Infinity) {
  const gap = large ? 12 : 8;
  const mixed = items.some(g => g.rankBFormat === "square") && items.some(g => g.rankBFormat === "reel");
  const count = large ? 2 : width >= 578 ? 6 : 4;
  const ratio = item => item.rankBFormat === "reel" ? 9/16 : 1;
  // Leave space for the selection ring without cropping portrait previews.
  const limit = large || viewportHeight < 84 ? Infinity : viewportHeight - 7;
  const rows = [];
  let y = 0;
  for (let start=0; start<items.length; start+=count) {
    const part=items.slice(start,start+count);
    const sum=part.reduce((n,g)=>n+ratio(g),0);
    const maxHeight=(width-gap*(count-1))/(count*(mixed ? 25/32 : ratio(part[0])));
    const height=Math.max(1, Math.min(limit, (width-gap*(part.length-1))/sum, Math.max(maxHeight, (width-gap*(count-1))/count)));
    const widths=part.map(g=>height*ratio(g));
    rows.push({start, y, height, widths});
    y+=height+gap;
  }
  return {rows, height:Math.max(0,y-gap), gap};
}

// This gate affects only the two WebApp pickers. Raw graphics (including
// their paired reel assets) stay in the same catalog and selection cache.
export const RANK_B_REELS_ENABLED = false;

export function webRankBLists(rows) {
  if (RANK_B_REELS_ENABLED) {
    return { image: rankBGallery(rows), video: rankBGallery(rows, "video") };
  }
  // Ignore any already expanded reel view restored by an older session.
  const square = { image: [], video: [] };
  for (const row of rows) {
    if (!row || row.rankBFormat === "reel" || String(row.active).toLowerCase() === "false") continue;
    addView(square, row, "square");
  }
  return square;
}

// Emit both views next to each other. Never make a video or image placeholder.
export function rankBGallery(rows, media = "image") {
  const pairs = [], singles = [];
  for (const row of rows) {
    const {square, reel} = rankBChoices([row]);
    const views = [square[media][0], reel[media][0]].filter(Boolean);
    (views.length === 2 ? pairs : singles).push(...views);
  }
  return pairs.concat(singles);
}

export function pickView(views, key, format) {
  return views.find(v => v.rankBKey === key && v.rankBFormat === format)
    || views.find(v => v.rankBKey === key)
    || views.find(v => v.rankBFormat === format)
    || views[0] || null;
}

export const REEL_HEIGHT = (320 * 16) / 9;
export const REEL_RATIO = 1080 / 320;
export const STRIP_HEIGHT = (120 * 320) / 1080;

export function swipeStep(dx, dy, width) {
  return Math.abs(dx) >= Math.max(24, width * 0.105) && Math.abs(dx) > Math.abs(dy) * 1.4
    ? dx < 0
      ? 1
      : -1
    : 0;
}

// On phone layouts a light phone panel is next to the achiever. Trophy
// layouts reserve a light space on the other side for the profile.
export function rankBStripLayout(panel, field) {
  return {
    phonePanel: panel > 135 && panel > field + 62,
    wishes: field > 150 && field > panel + 62,
    ink: field > 138 ? "#111" : "#fff",
  };
}

// Render the fixed artwork only once during recording. A fresh 1080 x 1920
// stage canvas on every frame otherwise causes large allocation spikes.
export function captureRankBOverlay(stage, pixelRatio) {
  const media = stage.find(".rank-b-media").filter((node) => node.visible());
  try {
    media.forEach((node) => node.hide());
    return stage.toCanvas({ pixelRatio });
  } finally {
    media.forEach((node) => node.show());
  }
}

// The editor loops a preview, but the downloaded clip should begin at frame 0.
export async function rewindRankBVideo(video) {
  video.pause();
  await new Promise((resolve, reject) => {
    const finish = () => {
      clearTimeout(timer);
      video.removeEventListener("seeked", finish);
      if (video.seeking || video.readyState < 2) reject(new Error("Video frame unavailable"));
      else resolve();
    };
    const timer = setTimeout(finish, 4500);
    video.addEventListener("seeked", finish, { once: true });
    video.currentTime = 0;
    if (!video.seeking) finish();
  });
}

// Reference coordinates are in artwork pixels, independent of CSS preview size.
export function rankBBoxes(right, reel, trophy, trip) {
  const h = reel ? 1920 : 1080;
  const mirror = (x, width = 0) => right ? 1080 - x - width : x;
  const box = (x, y, width, height) => ({x:mirror(x, width), y, width, height});
  const center = reel ? mirror(565) : right ? 290 : 770;
  const incomeY = h - 277;
  return {
    h, center, nameY: reel ? 669 : right ? 363 : 354,
    secondY: reel ? 744 : right ? 401 : 391,
    portrait: box(0, reel ? 980 : trophy ? 139 : 118, trophy || reel ? 523 : 496, reel ? 625 : trophy ? 622 : 643),
    rank: box(reel || trophy ? 531 : 499, reel ? 1000 : 484, reel || trophy ? 527 : 557, reel ? 295 : trip ? 162 : 215),
    tripText: box(531, reel ? 1372 : 651, 514, reel ? 67 : 46),
    trip: box(583, reel ? 1460 : 709, 185, 218),
    frame: box(-37, h-334, 716, 208),
    amount: box(17, incomeY, trip ? 555 : 613, 137),
    promoter: trophy ? box(776, h-365, 304, 365) : box(817, h-345, 263, 345),
    profileX: mirror(trophy ? 602 : 595),
    phoneX: mirror(211), companyX: mirror(752),
  };
}

// Center inside the amount area, including the rupee, separators and /- glyph.
export function fitIncome(text, box, aspects) {
  const tokens = String(text || "").match(/\/-|./g) || [];
  const unitWidth = tokens.reduce((sum, t) => sum + (aspects.symbolAspects[t] ?? aspects.digitAspect), 0);
  const digitHeight = Math.min(105, (box.width - 10) / Math.max(1, unitWidth));
  return {startX: box.x + (box.width - unitWidth * digitHeight) / 2,
    y: box.y + (box.height - digitHeight) / 2, digitHeight, spacing: 0};
}

export function rankBUplines(images, right, reel) {
  const list = images.filter(Boolean), count = list.length;
  if (!count) return [];
  const gap = reel ? 1.29 : 1.16;
  const size = Math.min(86, 730 / (1 + (count - 1) * gap));
  const center = count === 6 ? reel ? 540 : right ? 522 : 560 : 540;
  return list.map((image, i) => ({
    image, key: i,
    x: (center + (i - (count-1)/2) * size * gap - size/2) / REEL_RATIO,
    y: ((reel ? 92 : 70) - size/2) / REEL_RATIO,
    size: size / REEL_RATIO, padding: size / (REEL_RATIO * 100),
  }));
}
