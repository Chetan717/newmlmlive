// Images and videos share a GraphicsLink. Never write these view objects back to the catalog.
import { getEditorGraphicSelectionKey } from "../../utils/editorTemplateSelection.js";

const url = (value) => (typeof value === "string" ? value.trim() : "");

export function rankBChoices(rows) {
  const choices = { square: { image: [], video: [] }, reel: { image: [], video: [] } };
  for (const row of rows) {
    if (!row || row.active === false || row.active === "false") continue;
    const key = getEditorGraphicSelectionKey(row);
    for (const format of ["square", "reel"]) {
      const reel = format === "reel";
      const image = url(reel ? row.reelBackgroundUrl : row.url);
      const video = url(reel ? row.reelBackgroundVideoUrl : row.backgroundVideoUrl || row.videoUrl);
      if (!image && !video) continue;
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
      if (image) choices[format].image.push(view);
      if (video) choices[format].video.push({ ...view, backgroundVideoUrl: video });
    }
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
  if (row?.rankBFormat === "reel") return ["profile", "company"];
  return url(row?.mute_footer) ? ["profile", "original", "company"] : ["original"];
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
