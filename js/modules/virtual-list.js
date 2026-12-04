/**
 * Small, deterministic fixed-row virtual window helper.
 * Keeps large library lists responsive without creating DOM nodes for off-screen rows.
 */
export function getVirtualRange(totalItems, scrollTop, viewportHeight, itemHeight = 60, overscan = 8) {
  const total = Math.max(0, Math.floor(Number(totalItems) || 0));
  const height = Math.max(1, Number(itemHeight) || 60);
  const viewport = Math.max(height, Number(viewportHeight) || height * 12);
  const top = Math.max(0, Number(scrollTop) || 0);
  const extra = Math.max(0, Math.min(50, Math.floor(Number(overscan) || 0)));
  const firstVisible = Math.min(total, Math.floor(top / height));
  const visibleCount = Math.ceil(viewport / height);
  const start = Math.max(0, firstVisible - extra);
  const end = Math.min(total, firstVisible + visibleCount + extra);
  return {
    start,
    end: Math.max(start, end),
    topPadding: start * height,
    bottomPadding: Math.max(0, (total - end) * height),
  };
}
