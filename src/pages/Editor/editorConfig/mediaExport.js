// Poster image export
export const IMAGE_EXPORT = {
  pixelRatio: { ios: 3, other: 8 },
  mimeType: "image/png",
  quality: 1,
  fileName: "mlmbooster.png",
  creditCost: 1,
};

// Live canvas video (WebM) and its browser preview
export const VIDEO_EXPORT = {
  pixelRatio: { ios: 2, other: 4 },
  previewRedrawMs: 33,
  warmupMs: 300,
  framesPerSecond: 30,
  bitsPerSecond: 8_000_000,
  mimeTypes: ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"],
  mimeType: "video/webm",
  fallbackDurationSeconds: 8,
  chunkIntervalMs: 100,
  progressIntervalMs: 250,
  creditCost: 2,
};

// Still poster with a soundtrack (MP4)
export const MUSIC_EXPORT = {
  maxDurationSeconds: 20,
  inputImage: "input.png",
  outputFile: "output.mp4",
  mimeType: "video/mp4",
  minCaptureUrlLength: 100,
  minOutputBytes: 1000,
  encoding: {
    size: "640:640",
    framesPerSecond: "1",
    videoCodec: "libx264",
    preset: "ultrafast",
    tune: "stillimage",
    audioCodec: "aac",
    audioBitrate: "128k",
    sampleRate: "44100",
    channels: "2",
    pixelFormat: "yuv420p",
  },
  progressIntervalMs: 600,
  timeoutsMs: { core: 45000, wasm: 60000, start: 30000 },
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

export function getMusicEncodingArgs(audioFile, duration) {
  const { encoding, inputImage, outputFile } = MUSIC_EXPORT;
  return [
    "-loop", "1",
    "-framerate", encoding.framesPerSecond,
    "-i", inputImage,
    "-i", audioFile,
    "-t", String(duration),
    "-vf", `scale=${encoding.size}`,
    "-c:v", encoding.videoCodec,
    "-preset", encoding.preset,
    "-tune", encoding.tune,
    "-c:a", encoding.audioCodec,
    "-b:a", encoding.audioBitrate,
    "-ar", encoding.sampleRate,
    "-ac", encoding.channels,
    "-pix_fmt", encoding.pixelFormat,
    "-r", encoding.framesPerSecond,
    "-shortest",
    "-avoid_negative_ts", "make_zero",
    "-movflags", "+faststart",
    outputFile,
  ];
}
