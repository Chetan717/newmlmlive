// Keep the matte and cleaned edge colours from RemoveBG. Only replace RGB well
// inside the foreground. Never sharpen across a transparent edge.
function luma(pixels, i) {
  return (pixels[i] + 2 * pixels[i + 1] + pixels[i + 2]) * 0.25;
}

export function restorePortraitDetail(cutout, source, width, height) {
  const row = width * 4;
  if (width < 5 || height < 5 || cutout.length !== row * height ||
      source.length !== cutout.length) return false;
  let changed = 0;
  let transparent = false;
  let mismatches = 0;
  for (let y = 2; y < height - 2; y++) {
    const end = (y + 1) * row - 8;
    for (let i = y * row + 8; i < end; i += 4) {
      const a = i + 3;
      if (cutout[a] < 16) transparent = true;
      if (cutout[a] !== 255 || source[a] !== 255 ||
          cutout[a - 4] < 255 || cutout[a + 4] < 255 ||
          cutout[a - row] < 255 || cutout[a + row] < 255 ||
          cutout[a - 8] < 255 || cutout[a + 8] < 255 ||
          cutout[a - 2 * row] < 255 || cutout[a + 2 * row] < 255 ||
          cutout[a - row - 4] < 255 || cutout[a - row + 4] < 255 ||
          cutout[a + row - 4] < 255 || cutout[a + row + 4] < 255) continue;

      // Refuse a mismatched decode (e.g. an older engine ignoring EXIF).
      const r = source[i], g = source[i + 1], b = source[i + 2];
      if (Math.abs(cutout[i] - r) + Math.abs(cutout[i + 1] - g) +
          Math.abs(cutout[i + 2] - b) > 115) {
        mismatches++;
        continue;
      }
      // Small, bounded luminance detail. No separate changes to skin colour.
      const detail = 4 * luma(source, i) - luma(source, i - 4) - luma(source, i + 4) -
        luma(source, i - row) - luma(source, i + row);
      const lift = Math.max(-5, Math.min(5, Math.round(detail * 0.05)));
      cutout[i] = r + lift;
      cutout[i + 1] = g + lift;
      cutout[i + 2] = b + lift;
      changed++;
    }
  }
  return transparent && changed > width * height * 0.01 && mismatches < changed * 0.12;
}
