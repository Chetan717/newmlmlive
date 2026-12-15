import { getCropExportSize } from "./cropEditorGeometry.js";

// Metadata follows the exact blobs through the two crop screens. No source
// photo is uploaded or written to storage, or attached to the RemoveBG input.
const initial = new WeakMap();
const completed = new WeakMap();
const webpPhotos = new WeakSet();

export function rememberPortraitCrop(source, blob, crop) {
  if (!(source instanceof Blob) || !(blob instanceof Blob) ||
      !/^image\/(jpeg|png|webp)$/i.test(source.type) ||
      crop.nativeLongestSide < 896 || Math.max(crop.width, crop.height) !== 800) return;
  initial.set(blob, { source, crop });
}

// Called only after the existing successful, non-cancelled background removal.
export function linkPortraitDetail(input, mask, upline = false) {
  const entry = initial.get(input);
  if (!entry || !(mask instanceof Blob) || input === mask) return;
  initial.delete(input);
  completed.set(mask, { ...entry, upline });
}

export function isDetailedPortrait(blob) {
  return webpPhotos.has(blob);
}

export function portraitLimit(device, upline) {
  const memory = Number(device?.deviceMemory);
  const cores = Number(device?.hardwareConcurrency);
  if ((memory > 0 && memory <= 2) || (cores > 0 && cores <= 2)) return 0;
  if (upline) return 960;
  return memory >= 6 && cores >= 6 ? 1600 : 1280;
}

function dimensions(crop, target) {
  const scale = target / Math.max(crop.width, crop.height);
  return {
    width: Math.max(1, Math.round(crop.width * scale)),
    height: Math.max(1, Math.round(crop.height * scale)),
  };
}

// Speculatively prepare the default crop while the user looks at the preview.
// The worker only reuses it when Done has the same geometry AND colour filter.
function previewCrop({ image, w, h, box, ratio, dw, dh, filter }) {
  const sourceWidth = image.naturalWidth || image.width;
  const nativeLongestSide = Math.max(box.w, box.h) * sourceWidth / dw;
  const { width, height } = getCropExportSize(ratio, nativeLongestSide, true);
  const scale = width / box.w;
  return {
    width, height, nativeLongestSide, sourceWidth, filter,
    dw: dw * scale, dh: dh * scale, rot: 0, fH: false, fV: false,
    cx: width / 2 + (w / 2 - (box.x + box.w / 2)) * scale,
    cy: height / 2 + (h / 2 - (box.y + box.h / 2)) * scale,
  };
}

// Start only once the normal final crop preview has loaded. If anything goes
// wrong, the editor still owns its unchanged canvas and original encoder.
export function preparePortraitDetail(mask, signal, getPreview) {
  const entry = completed.get(mask);
  if (!entry || signal.aborted || typeof Worker !== "function" ||
      typeof OffscreenCanvas !== "function" || typeof createImageBitmap !== "function") return null;
  const { crop, source, upline } = entry;
  const target = Math.min(Math.round(crop.nativeLongestSide), portraitLimit(globalThis.navigator, upline));
  if (!(target >= 896)) return null;
  const size = dimensions(crop, target);
  function request(finalCrop) {
    const available = Math.round(finalCrop.nativeLongestSide * size.width / finalCrop.sourceWidth);
    const limit = available >= target - 2 ? target : available;
    if (!(limit >= Math.max(finalCrop.width, finalCrop.height) * 1.1)) return null;
    return { crop: finalCrop, ...dimensions(finalCrop, limit) };
  }
  let worker, timer, finish;
  function stop(result = null) {
    clearTimeout(timer);
    signal.removeEventListener("abort", cancel);
    worker?.terminate();
    worker = null;
    finish?.(result);
    finish = null;
  }
  function cancel() { stop(); }

  try {
    worker = new Worker(new URL("./portraitDetail.worker.js", import.meta.url), { type: "module" });
    signal.addEventListener("abort", cancel, { once: true });
    worker.onerror = (event) => { event.preventDefault(); cancel(); };
    worker.onmessageerror = cancel;
    worker.onmessage = ({ data }) => {
      if (data === "ready") {
        if (!finish) clearTimeout(timer);
        return;
      }
      if (finish && data instanceof Blob && data.type === "image/webp" && data.size > 0) {
        webpPhotos.add(data);
        stop(data);
      } else cancel();
    };
    timer = setTimeout(cancel, 2500);
    const preview = getPreview && request(previewCrop(getPreview()));
    worker.postMessage({ source, mask, crop, ...size, preview });
  } catch {
    cancel();
    return null;
  }

  return {
    signal,
    render(finalCrop) {
      const job = request(finalCrop);
      if (!worker || finish || !job) {
        cancel();
        return null;
      }
      return new Promise((resolve) => {
        finish = resolve;
        clearTimeout(timer);
        // A fast tap or a stalled worker must never hold up the normal save.
        timer = setTimeout(cancel, 550);
        try {
          worker.postMessage(job);
        } catch { cancel(); }
      });
    },
  };
}

export async function encodePortrait(detail, crop, standardEncode) {
  if (detail) {
    try {
      const result = await detail.render(crop);
      if (detail.signal.aborted || result) return result;
    } catch {
      if (detail.signal.aborted) return null;
    }
  }
  return standardEncode();
}
