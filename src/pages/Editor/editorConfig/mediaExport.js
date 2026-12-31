// Poster image export
export const IMAGE_EXPORT = {
  pixelRatio: { ios: 3, other: 8 },
  mimeType: "image/png",
  quality: 1,
  fileName: "mlmbooster.png",
  creditCost: 1,
};

// Preview rendering is independent of the exported frame rate.
export const VIDEO_EXPORT = {
  // Only Konva filter caching uses this ratio. MP4 dimensions are independent.
  pixelRatio: { ios: 2, other: 4 },
  previewRedrawMs: 16,
  minWidth: 1080,
  videoCodec: "libx264",
  preset: "ultrafast",
  crf: "17",
  audioBitrate: "192k",
  creditCost: 2,
};

// Both animated templates and still posters use the same MP4 engine.
export const MUSIC_EXPORT = {
  maxDurationSeconds: 20,
  inputImage: "artwork.png",
  outputFile: "design.mp4",
  mimeType: "video/mp4",
  minOutputBytes: 1000,
  timeoutsMs: { load: 60000, start: 30000, encode: 180000 },
  codecSources: [
    {
      label: "jsdelivr",
      core: "https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.6/dist/esm/ffmpeg-core.js",
      wasm: "https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.6/dist/esm/ffmpeg-core.wasm",
    },
    {
      label: "unpkg",
      core: "https://unpkg.com/@ffmpeg/core@0.12.6/dist/esm/ffmpeg-core.js",
      wasm: "https://unpkg.com/@ffmpeg/core@0.12.6/dist/esm/ffmpeg-core.wasm",
    },
  ],
};

export const DOWNLOAD_TIMING = {
  deselectWaitMs: 80,
  clearProgressMs: 800,
  revokeVideoUrlMs: 8000,
};

export const MUSIC_LIBRARY = {
  collection: "music",
  pageSize: 15,
  maxSearchLength: 30,
  searchDelayMs: 400,
  loadMoreDistancePx: 80,
  fallbackExtension: "mp3",
  fallbackMimeType: "audio/mpeg",
  categories: [
    { key: "all", label: "All" },
    { key: "hindi-motivation", label: "Hindi Motivation" },
    { key: "inspiration", label: "Inspiration" },
    { key: "special", label: "Special" },
  ],
};

const SOURCE = "background.media";
const TRACK = "soundtrack.media";
const { inputImage, outputFile, timeoutsMs } = MUSIC_EXPORT;

// Keep matching HD originals at their own size, including 1280px squares.
// Bound a single rendered frame to about 4 MP for the mobile WASM heap.
export function editorVideoSize(video, isReel) {
  const width = video?.videoWidth || 0;
  const height = video?.videoHeight || 0;
  const aspect = isReel ? 16 / 9 : 1;
  const matches = Math.abs(width * aspect - height) < 2;
  const step = isReel ? 18 : 2;
  const full = matches ? Math.round(width / step) * step : 0;
  const w = Math.min(isReel ? 1440 : 1920, Math.max(VIDEO_EXPORT.minWidth, full));
  return { width: w, height: Math.round(w * aspect) };
}

// Keep everything above the moving background, including user photos, the
// chosen footer, rank, logo and text. Restore nodes synchronously before paint.
export async function captureEditorArtwork(stage, video, width) {
  const hidden = new Set(stage.find("Transformer").filter(node => node.visible()));
  if (video) {
    const movie = stage.find("Image").find(node => node.image() === video);
    if (!movie || !movie.isVisible()) throw new Error("Video layer not ready");
    const siblings = movie.getParent().getChildren();
    for (const node of siblings) {
      if (node.visible()) hidden.add(node);
      if (node === movie) break;
    }
  }
  let canvas;
  try {
    hidden.forEach(node => node.hide());
    canvas = stage.toCanvas({ pixelRatio: width / stage.width() });
  } finally {
    hidden.forEach(node => node.show());
  }
  try {
    const png = await new Promise((resolve, reject) =>
      canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("Empty artwork")), "image/png")
    );
    return new Uint8Array(await png.arrayBuffer());
  } finally {
    canvas.width = canvas.height = 0;
  }
}

const videoOptions = [
  "-c:v", VIDEO_EXPORT.videoCodec, "-preset", VIDEO_EXPORT.preset,
  "-crf", VIDEO_EXPORT.crf, "-threads", "1", "-pix_fmt", "yuv420p",
];
const aac = ["-c:a", "aac", "-b:a", VIDEO_EXPORT.audioBitrate, "-ac", "2"];
const finish = ["-map_metadata", "-1", "-movflags", "+faststart", outputFile];

export function getMusicEncodingArgs(audioFile, duration) {
  const seconds = Math.min(duration || MUSIC_EXPORT.maxDurationSeconds, MUSIC_EXPORT.maxDurationSeconds);
  return [
    "-hide_banner", "-framerate", "5", "-i", inputImage, "-i", audioFile,
    "-map", "0:v:0", "-map", "1:a:0", "-t", String(seconds),
    // Decode one full-size PNG, then hold its frame without decoding it again.
    "-vf", "format=yuv420p,setsar=1,tpad=stop_mode=clone:stop=-1",
    ...videoOptions, "-tune", "stillimage", ...aac, "-shortest", ...finish,
  ];
}

export function getVideoEncodingArgs({ width, height, duration, replaceAudio, audioCodec }) {
  const clip = Number.isFinite(duration) && duration > 0 ? ["-t", String(duration)] : [];
  return [
    "-hide_banner", "-threads", "1", "-i", SOURCE, "-i", inputImage,
    ...(replaceAudio ? ["-stream_loop", "-1", "-i", TRACK] : []),
    "-filter_complex_threads", "1",
    "-filter_complex",
    `[0:v:0]scale=${width}:${height}:flags=bicubic,setsar=1[base];` +
      "[base][1:v:0]overlay=0:0:repeatlast=1:eof_action=repeat[out]",
    "-map", "[out]", "-map", replaceAudio ? "2:a:0" : "0:a:0?",
    // Keep input presentation timestamps. Do not sample at the UI refresh rate.
    ...clip, "-vsync", "0", "-enc_time_base", "-1", ...videoOptions,
    "-g", "60", "-maxrate", height > 1080 ? "24M" : "18M",
    "-bufsize", height > 1080 ? "48M" : "36M",
    ...(!replaceAudio && audioCodec === "aac" ? ["-c:a", "copy"] : aac),
    ...(replaceAudio ? ["-shortest"] : []), ...finish,
  ];
}

// The deployed 0.12.6 core may not expose ffprobe. Read only the stream
// headers so AAC can be copied unchanged and other formats can be converted.
async function sourceAudio(engine) {
  let codec, hasVideo = false;
  const inspect = ({ message }) => {
    if (/Stream #0:\d+.*Video:/i.test(message)) hasVideo = true;
    const audio = message.match(/Stream #0:\d+.*Audio:\s*([\w-]+)/i);
    if (audio && !codec) codec = audio[1].toLowerCase();
  };
  engine.on("log", inspect);
  try {
    const code = await engine.exec([
      "-hide_banner", "-i", SOURCE, "-map", "0:v:0", "-map", "0:a:0?",
      "-frames:v", "0", "-c", "copy", "-f", "null", "-",
    ], 10000);
    return code === 0 && hasVideo ? (codec || "none") : "unknown";
  } catch {
    return "unknown"; // optional mapping still retains audio with an AAC encode
  } finally {
    engine.off("log", inspect);
  }
}

export async function renderEditorMP4({
  engine, stage, video, source, music, isReel, duration, artwork, onProgress, onSilent,
}) {
  if (video ? !source?.size : !music?.size) throw new Error("Missing video or music");
  const size = editorVideoSize(video, isReel);
  const png = artwork || await captureEditorArtwork(stage, video, size.width);
  const paths = [inputImage, outputFile];
  const progress = ({ progress: ratio }) => {
    if (Number.isFinite(ratio)) onProgress?.(Math.min(.99, Math.max(0, ratio)));
  };
  try {
    // writeFile transfers ownership of its Uint8Array. Keep the PNG for
    // exact comparison if a user changes the footer in the caption sheet.
    await engine.writeFile(inputImage, artwork ? png.slice() : png);
    if (video) {
      paths.push(SOURCE);
      await engine.writeFile(SOURCE, new Uint8Array(await source.arrayBuffer()));
    }
    if (music) {
      paths.push(TRACK);
      await engine.writeFile(TRACK, new Uint8Array(await music.arrayBuffer()));
    }
    const audioCodec = video && !music ? await sourceAudio(engine) : null;
    if (audioCodec === "none") onSilent?.();
    const args = video
      ? getVideoEncodingArgs({ ...size, duration: video.duration, replaceAudio: !!music, audioCodec })
      : getMusicEncodingArgs(TRACK, duration);
    engine.on("progress", progress);
    const result = await engine.exec(args, timeoutsMs.encode);
    if (result !== 0) throw new Error("Video encoding failed");
    const bytes = await engine.readFile(outputFile);
    if (!(bytes instanceof Uint8Array) || bytes.length < MUSIC_EXPORT.minOutputBytes ||
        String.fromCharCode(...bytes.subarray(4, 8)) !== "ftyp") {
      throw new Error("Invalid MP4");
    }
    return new Blob([bytes], { type: MUSIC_EXPORT.mimeType });
  } finally {
    engine.off("progress", progress);
    await Promise.all(paths.map(path => engine.deleteFile(path).catch(() => {})));
  }
}

function deadline(promise, ms) {
  let timer;
  return Promise.race([
    promise,
    new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error("Video processing timed out")), ms);
    }),
  ]).finally(() => clearTimeout(timer));
}

async function fetchMedia(url, signal, cache = "default") {
  const response = await fetch(url, { signal, cache });
  if (!response.ok || response.headers.get("content-type")?.includes("text/html")) {
    throw new Error("Incomplete media response");
  }
  const blob = await response.blob();
  if (!blob.size) throw new Error("Empty media response");
  // Some CDNs return a complete clip as a range. Never encode a fragment.
  if (response.status === 206) {
    const range = response.headers.get("content-range")?.match(/^bytes 0-(\d+)\/(\d+)$/i);
    if (!range || Number(range[1]) + 1 !== blob.size || Number(range[2]) !== blob.size) {
      throw new Error("Incomplete media response");
    }
  }
  return blob;
}

// Pull the pinned JS/WASM pair in parallel using the browser's HTTP cache.
// Keep WASM out of the app bundle. Every failed mirror gets a fresh worker.
async function startFFmpeg(signal) {
  const { FFmpeg } = await import("@ffmpeg/ffmpeg");
  for (const src of MUSIC_EXPORT.codecSources) {
    if (signal.aborted) break;
    const worker = new FFmpeg();
    const requests = new AbortController();
    const stop = () => { requests.abort(); worker.terminate(); };
    signal.addEventListener("abort", stop, { once: true });
    let coreURL, wasmURL;
    try {
      const [core, wasm] = await deadline(Promise.all([
        fetchMedia(src.core, requests.signal, "force-cache"),
        fetchMedia(src.wasm, requests.signal, "force-cache"),
      ]), timeoutsMs.load);
      if (signal.aborted) throw new Error("Cancelled");
      coreURL = URL.createObjectURL(core.slice(0, core.size, "text/javascript"));
      wasmURL = URL.createObjectURL(wasm.slice(0, wasm.size, "application/wasm"));
      await deadline(worker.load({ coreURL, wasmURL }), timeoutsMs.start);
      if (signal.aborted) throw new Error("Cancelled");
      return worker;
    } catch {
      stop();
    } finally {
      signal.removeEventListener("abort", stop);
      if (coreURL) URL.revokeObjectURL(coreURL);
      if (wasmURL) URL.revokeObjectURL(wasmURL);
    }
  }
  throw new Error("Video engine unavailable");
}

function sameArtwork(a, b) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

// One private session per mounted editor. No photos, rendered designs or
// audio files are persisted. A new selection invalidates stale requests.
export function createVideoSession(loadEngine = startFFmpeg) {
  let loader, source, job, generation = 0;

  function dropWorker() {
    loader?.controller.abort();
    loader?.worker?.terminate();
    loader = null;
  }

  function engine() {
    if (!loader) {
      const entry = { controller: new AbortController() };
      loader = entry;
      entry.promise = loadEngine(entry.controller.signal).then(worker => {
        if (loader !== entry) {
          worker.terminate();
          throw new Error("Cancelled");
        }
        entry.worker = worker;
        return worker;
      }).catch(error => {
        if (loader === entry) loader = null;
        throw error;
      });
    }
    return loader.promise;
  }

  function original(url) {
    if (!url) return null;
    if (source?.url !== url) {
      source?.controller.abort();
      const entry = { url, controller: new AbortController() };
      source = entry;
      entry.promise = deadline(fetchMedia(url, entry.controller.signal), timeoutsMs.load)
        .catch(error => {
          entry.controller.abort();
          if (source === entry) source = null;
          throw error;
        });
    }
    return source.promise;
  }

  const warm = url => Promise.all([engine(), original(url)]);

  function cancelPending() {
    generation++;
    if (job && !job.ready) {
      if (job.encoding) dropWorker();
      job = null;
    }
  }

  function dispose() {
    cancelPending();
    source?.controller.abort();
    source = null;
    job = null;
    dropWorker();
  }

  async function render({ stage, video, url, music, isReel, onProgress }) {
    const request = ++generation;
    if (!stage || (url && (!video || video.readyState < 1))) throw new Error("Video not ready");
    const { width } = editorVideoSize(video, isReel);
    const artwork = await captureEditorArtwork(stage, video, width);
    if (request !== generation) throw new Error("Design changed");
    if (job && job.url === url && job.music === music && job.isReel === isReel &&
        job.width === width && sameArtwork(job.artwork, artwork)) {
      if (onProgress) {
        job.notify = onProgress;
        onProgress(job.percent, job.label);
      }
      return job.promise;
    }
    // A confirmed footer/photo change must never save the earlier result.
    if (job?.encoding) dropWorker();
    const entry = { url, music, isReel, width, artwork, notify: onProgress };
    job = entry;
    const update = (percent, label) => {
      if (job !== entry) return;
      entry.percent = Math.max(entry.percent || 0, percent);
      entry.label = label;
      entry.notify?.(entry.percent, label);
    };
    entry.promise = (async () => {
      update(12, "Preparing HD video…");
      const [worker, blob] = await warm(url);
      if (job !== entry) throw new Error("Cancelled");
      entry.encoding = true;
      update(24, "Creating HD MP4…");
      const result = await deadline(renderEditorMP4({
        engine: worker, stage, video, source: blob, music, isReel, artwork,
        onProgress: ratio => update(24 + Math.round(70 * ratio), "Creating HD MP4…"),
        onSilent: () => { entry.silent = true; },
      }), timeoutsMs.encode + 15000);
      if (job !== entry) throw new Error("Cancelled");
      entry.encoding = false;
      entry.ready = true;
      update(95, "Saving MP4…");
      entry.notify = null;
      return { blob: result, silent: !!entry.silent };
    })().catch(error => {
      if (job === entry) {
        if (entry.encoding) dropWorker();
        job = null;
      }
      throw error;
    });
    return entry.promise;
  }
  return { warm, render, cancelPending, dispose };
}

// Keep the native bridge's existing message contract and avoid base64 on web.
export async function saveEditorMP4(blob, stillCurrent) {
  const fileName = `mlmbooster_${Date.now()}.mp4`;
  const bridge = window.ReactNativeWebView;
  if (bridge?.postMessage) {
    const base64 = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reader.onabort = () => reject(new Error("Cannot read MP4"));
      reader.readAsDataURL(blob);
    });
    if (!stillCurrent()) throw new Error("Design changed");
    bridge.postMessage(JSON.stringify({ type: "DOWNLOAD_VIDEO", fileName, base64, mimeType: MUSIC_EXPORT.mimeType }));
  } else {
    if (!stillCurrent()) throw new Error("Design changed");
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = fileName;
    document.body.appendChild(link);
    try {
      link.click();
    } finally {
      link.remove();
      setTimeout(() => URL.revokeObjectURL(link.href), DOWNLOAD_TIMING.revokeVideoUrlMs);
    }
  }
}
