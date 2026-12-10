// Widths are in canvas pixels. Side fade uses a fraction of image width.
export const PORTRAIT_FADE = {
  bottomPixels: 30,
  edgeBottomPixels: 0,
  sideFraction: 0.07,
  minimumSideAlpha: 0.4,
};

export const FadeBottomFilter = (imageData) => {
  const { data, width, height } = imageData;

  const borderSize = PORTRAIT_FADE.bottomPixels;

  for (let y = 0; y < height; y++) {
    let alpha = 2;

    if (y >= height - borderSize) {
      const t = (y - (height - borderSize)) / borderSize;
      alpha = 1 - t;
    }

    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      data[idx + 3] = Math.min(data[idx + 3], Math.round(255 * alpha));
    }
  }
};

export const FadeEdgesFilter = (imageData) => {
  const { data, width, height } = imageData;
  if (width <= 1 || height <= 1) return;

  const bottomBorder = PORTRAIT_FADE.edgeBottomPixels;
  const sideFade = PORTRAIT_FADE.sideFraction;
  const minSideAlpha = PORTRAIT_FADE.minimumSideAlpha;

  const wMax = width - 1;

  const clamp01 = (value) => Math.max(0, Math.min(1, value));

  // Smooth transition instead of hard linear fade
  const smoothstep = (value) => {
    const t = clamp01(value);
    return t * t * (3 - 2 * t);
  };

  for (let y = 0; y < height; y++) {
    let bottomAlpha = 1;

    if (y >= height - bottomBorder) {
      const t = clamp01(
        (y - (height - bottomBorder)) / Math.max(1, bottomBorder - 1),
      );

      bottomAlpha = 1 - smoothstep(t);
    }

    for (let x = 0; x < width; x++) {
      const px = x / wMax;

      const leftProgress = smoothstep(px / sideFade);
      const rightProgress = smoothstep((1 - px) / sideFade);

      const leftAlpha = minSideAlpha + (1 - minSideAlpha) * leftProgress;

      const rightAlpha = minSideAlpha + (1 - minSideAlpha) * rightProgress;

      const alpha = clamp01(bottomAlpha * Math.min(leftAlpha, rightAlpha));

      const idx = (y * width + x) * 4;
      data[idx + 3] = Math.round(data[idx + 3] * alpha);
    }
  }
};
