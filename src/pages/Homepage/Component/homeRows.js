// Shared by a list's rows. Subscribe once and only measure visible labels.
// Avoid forced layout and React state updates while a keep-alive page is hidden.
export function observeHomeRows(list) {
  if (!list) return;
  const sections = Array.from(list.children);
  const live = new Set();
  const labels = new Map();
  let disposed = false;

  const onSize = (entries) => {
    if (disposed) return;
    const updated = new Set();
    for (const { target, contentRect } of entries) {
      const pair = labels.get(target);
      if (!pair || !contentRect.width) continue;
      if (target === pair.box) pair.available = contentRect.width;
      else pair.required = contentRect.width;
      updated.add(pair);
    }
    for (const { box, available, required } of updated) {
      if (available && required) box.toggleAttribute("data-ml-overflow", required > available + 1);
    }
  };
  const sizes = typeof ResizeObserver === "function" ? new ResizeObserver(onSize) : null;
  function measureFallback() {
    const entries = Array.from(labels.keys(), target => ({
      target, contentRect: { width: target.clientWidth }
    }));
    onSize(entries);
  }
  function watch(section, enabled) {
    if (live.has(section) === enabled) return;
    if (enabled) live.add(section);
    else live.delete(section);
    section.toggleAttribute("data-ml-row-live", enabled);
    for (const box of section.querySelectorAll("[data-ml-label]")) {
      const text = box.firstElementChild?.firstElementChild;
      if (!text) continue;
      if (enabled) {
        const pair = { box };
        labels.set(box, pair);
        labels.set(text, pair);
        sizes?.observe(box);
        sizes?.observe(text);
      } else {
        sizes?.unobserve(box);
        sizes?.unobserve(text);
        labels.delete(box);
        labels.delete(text);
      }
    }
  }
  const rows = typeof IntersectionObserver === "function" ?
    new IntersectionObserver(entries => {
      if (disposed) return;
      for (const e of entries) watch(e.target, e.isIntersecting);
      if (!sizes) measureFallback();
    }, { rootMargin: "200px 0px" }) : null;
  for (const section of sections) {
    if (rows) rows.observe(section);
    else watch(section, true);
  }
  if (!sizes) {
    measureFallback();
    window.addEventListener("resize", measureFallback);
  }
  return () => {
    disposed = true;
    rows?.disconnect();
    sizes?.disconnect();
    if (!sizes) window.removeEventListener("resize", measureFallback);
    for (const section of live) section.removeAttribute("data-ml-row-live");
    live.clear();
    labels.clear();
  };
}
