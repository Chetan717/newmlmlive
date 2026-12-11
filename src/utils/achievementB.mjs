export function usableAwards(rows) {
  if (!Array.isArray(rows)) return [];
  return rows.filter(row => row?.id != null && row.name?.trim() &&
    row.nameDesignUrl?.trim() && row.achievementDesignUrl?.trim());
}

// Coordinates are in the editor's 320 × 320 design space. Mirror positions only.
export function achievementLayout(right) {
  const box = (x, y, width, height) => ({ x: right ? 320 - x - width : x, y, width, height });
  return {
    portrait: box(4, 50, 130, 196),
    sticker: box(4, 185, 130, 65),
    name: box(153, 86, 151, 16),
    city: box(148, 102, 161, 10),
    title: box(140, 139, 175, 63),
    prize: box(157, 204, 75, 70),
  };
}
export function contain(image, box, bottom = false) {
  if (!image?.width || !image?.height) return box;
  const scale = Math.min(box.width / image.width, box.height / image.height);
  const width = image.width * scale, height = image.height * scale;
  return { width, height, x: box.x + (box.width - width) / 2,
    y: box.y + (box.height - height) * (bottom ? 1 : 0.5) };
}

// Find the ribbon's solid run near its base, ignoring transparent PNG padding.
export function ribbonAnchor(image, bounds) {
  const canvas = document.createElement("canvas");
  canvas.width = 160;
  canvas.height = 80;
  const ctx = canvas.getContext("2d");
  try {
    ctx.drawImage(image, 0, 0, 160, 80);
    const pixels = ctx.getImageData(0, 0, 160, 80).data;
    let best = null;
    for (let y = 76; y >= 63; y--) {
      let start = 0;
      for (let x = 0; x <= 160; x++) {
        if (x < 160 && pixels[(160 * y + x) * 4 + 3] >= 235) continue;
        if (x - start > (best?.length || 0)) best = { start, length: x - start, y };
        start = x + 1;
      }
    }
    if (best && best.length >= 64) return {
      left: bounds.x + (best.start + 2) * bounds.width / 160,
      right: bounds.x + (best.start + best.length - 2) * bounds.width / 160,
      y: bounds.y + (best.y + 0.5) * bounds.height / 80,
    };
  } catch { /* A non-readable image still uses the centered ribbon inset. */ }
  return { left: bounds.x + bounds.width * 0.13, right: bounds.x + bounds.width * 0.87,
    y: bounds.y + bounds.height * 0.91 };
}
