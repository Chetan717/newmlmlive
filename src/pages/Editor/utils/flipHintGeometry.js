/**
 * Find the visible hint position of a Konva Image without modifying its state.
 * Returns stage-space coordinates; DOM overlay uses stage-relative percentages.
 */
export function getFlipHintPosition(node, stageWidth = 320, stageHeight = 320, target = "rank") {
  if (!node || !node.image?.() || !node.visible?.()) return null;
  let box;
  try {
    box = node.getClientRect({ skipShadow: true, skipStroke: true });
  } catch {
    return null;
  }
  if (!box || ![box.x, box.y, box.width, box.height].every(Number.isFinite)) return null;
  const left = Math.max(0, box.x);
  const right = Math.min(stageWidth, box.x + box.width);
  const top = Math.max(0, box.y);
  const bottom = Math.min(stageHeight, box.y + box.height);
  if (right - left < 20 || bottom - top < 20) return null;
  // Stay within the photo and keep the label inside the 320x320 editor.
  const x = Math.max(40, Math.min(stageWidth - 40, (left + right) / 2));
  // Move the hand down to the chest on short footer portraits. Preserve the
  // previous 2% nudge on large profile images, including Target Raftaar.
  const isFooter = target === "profile" && top >= stageHeight / 2;
  const middle = (top + bottom) / 2 + (target === "profile" ? stageHeight * 0.02 : 0);
  const y = isFooter
    ? Math.min(stageHeight - 25, top + (bottom - top) * 0.71)
    : Math.max(38, Math.min(stageHeight - 38, middle));
  return { x, y };
}
