export const CANVAS = {
  width: 320,
  height: 320,
  editorDisplayWidth: "min(320px, 92vw)",
};

export const IMAGE_CONTROLS = {
  dragRange: 20,
  minTransformSize: 10,
  minBoundingBox: 20,
  minPinchSize: 30,
  pinchReleaseDelayMs: 200,
};

export const FLIP_HINTS = {
  rank: { delayMs: 480, topf: 1 },
  profile: { delayMs: 0, topf: 7 },
};

export const CANVAS_VIEW = {
  preview: {
    page: "flex w-full flex-col items-center justify-start overflow-visible",
    column: "relative w-full flex-shrink-0 px-0 py-0",
    frame: "relative mx-auto flex-shrink-0 overflow-hidden rounded-none border border-[#d6dce8] bg-transparent shadow-[0_8px_20px_rgba(15,23,42,0.12)] dark:border-[#344158]",
  },
  editor: {
    page: "flex flex-col justify-start items-center w-full h-[calc(100dvh-60px)] overflow-hidden",
    column: "relative w-full lg:w-1/3 flex-shrink-0 px-4 py-3",
    frame: "relative mx-auto flex-shrink-0 overflow-hidden rounded-none border border-[#d6dce8] bg-transparent shadow-[0_14px_34px_rgba(15,23,42,0.16)] dark:border-[#344158]",
  },
};
