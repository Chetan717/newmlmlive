export function resolveFooterSwipe(dx, dy, width) {
  if (Math.abs(dx) <= Math.abs(dy) || Math.abs(dx) < Math.min(52, width * 0.16)) return 0;
  return dx < 0 ? 1 : -1;
}

export function adjacentFooter(index, direction, count) {
  return (index + direction + count) % count;
}
