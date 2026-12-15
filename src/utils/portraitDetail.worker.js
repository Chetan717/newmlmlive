import { restorePortraitDetail } from "./portraitPixels.js";

// Coordinates come from the two existing editors, including rotation, flips,
// zoom and crop offsets. Scale the whole coordinate system, not just the photo.
function drawCrop(canvas, image, crop) {
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Canvas unavailable");
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.scale(canvas.width / crop.width, canvas.height / crop.height);
  ctx.translate(crop.cx, crop.cy);
  ctx.rotate(crop.rot * Math.PI / 180);
  ctx.scale(crop.fH ? -1 : 1, crop.fV ? -1 : 1);
  if (crop.filter && crop.filter !== "none") {
    if (!("filter" in ctx)) throw new Error("Canvas filters unavailable");
    ctx.filter = crop.filter;
    if (ctx.filter === "none") throw new Error("Filter unsupported");
  }
  ctx.drawImage(image, -crop.dw / 2, -crop.dh / 2, crop.dw, crop.dh);
  ctx.restore();
  return ctx;
}

async function prepare({ source, mask, crop, width, height }) {
  const matte = await createImageBitmap(mask);
  let photo;
  try {
    if (Math.abs(matte.width * crop.height / matte.height - crop.width) > 1) return null;
    photo = await createImageBitmap(source, {
      resizeWidth: crop.sourceWidth, resizeHeight: crop.sourceHeight, resizeQuality: "high",
    });
    if (photo.width !== crop.sourceWidth || photo.height !== crop.sourceHeight) return null;
    const canvas = new OffscreenCanvas(width, height);
    const ctx = drawCrop(canvas, photo, crop);
    photo.close();
    const original = ctx.getImageData(0, 0, width, height);
    ctx.clearRect(0, 0, width, height);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(matte, 0, 0, width, height);
    const cutout = ctx.getImageData(0, 0, width, height);
    if (!restorePortraitDetail(cutout.data, original.data, width, height)) return null;
    ctx.putImageData(cutout, 0, 0);
    return canvas;
  } finally {
    matte.close();
    photo?.close();
  }
}

async function render(image, job) {
  const output = new OffscreenCanvas(job.width, job.height);
  try {
    drawCrop(output, image, job.crop);
    const blob = await output.convertToBlob({ type: "image/webp", quality: 0.92 });
    return blob.type === "image/webp" && blob.size > 0 ? blob : null;
  } finally {
    output.width = output.height = 1;
  }
}

function sameCrop(a, b) {
  return a && a.width === b.width && a.height === b.height &&
    ["width", "height", "cx", "cy", "dw", "dh", "rot", "fH", "fV", "filter"]
      .every(key => a.crop[key] === b.crop[key]);
}

let prepared, cached, preview, requested = false;
self.onmessage = async ({ data }) => {
  try {
    if (data.source) {
      prepared = prepare(data);
      const image = await prepared;
      if (!image) return self.postMessage(null);
      self.postMessage("ready");
      if (!requested && data.preview) {
        preview = data.preview;
        cached = render(image, preview).catch(() => null);
      }
      return;
    }
    requested = true;
    const image = await prepared;
    if (!image) return self.postMessage(null);
    self.postMessage(await (sameCrop(preview, data) ? cached : render(image, data)));
  } catch {
    self.postMessage(null);
  }
};
