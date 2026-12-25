import { createPortal } from "react-dom";
import React, { memo, useLayoutEffect, useEffect, useRef, useState } from "react";
import { useLocation } from "react-router";
import { christmas } from "./christmas";
import "./holidayHeader.css";
import sky from "./winterSky.svg";
import sleigh from "./sleigh.svg";

const start = Date.parse(christmas.from);
const end = Date.parse(christmas.until);
function inSeason() {
  const now = Date.now();
  return christmas.enabled && now >= start && now < end;
}

function placeBanner(anchor, slot) {
  const scroll = anchor?.closest(".layout-scroll-container, .mlm-main-scroll-container");
  if (!scroll) return;

  // Scope to Home's own header. The app can keep other routes mounted here.
  const root = anchor.closest(".flex.min-h-full.w-full.flex-col, .flex.flex-col.w-full.gap-3.relative") || scroll;
  const homeHeader = root.querySelector(":scope > header");
  const search = homeHeader ? null : root.querySelector(
    'button[aria-label*="search" i],a[href="/search"],input[placeholder^="Search templates" i],input[type="search"],[role="search"]'
  );
  const header = homeHeader || search?.closest("header") ||
    scroll.parentElement?.querySelector(":scope > header");
  const inside = header && scroll.contains(header);
  const row = inside ? header.firstElementChild : null;
  // Older Home builds render an inline Search row rather than a <header>.
  let inline = inside ? null : search;
  while (inline && inline.parentElement !== root && !inline.parentElement.contains(anchor)) {
    inline = inline.parentElement;
  }
  if (inline === search || inline?.contains(anchor)) inline = null;
  slot.dataset.holidayHeader = "true";
  if (inside) {
    header.dataset.mlHolidayPinned = "";
    if (row) row.dataset.mlHolidaySky = "";
    header.append(slot);
  } else if (inline) {
    inline.dataset.mlHolidayInline = "";
    inline.dataset.mlHolidaySky = "";
    inline.after(slot);
  } else {
    // Alternate shell with Search above the scrolling area.
    if (header) header.dataset.mlHolidaySky = "";
    scroll.prepend(slot);
  }
  const pin = inside ? header : slot;
  let glass = false;
  function syncGlass() {
    const next = scroll.scrollTop > (glass ? 1 : 5);
    if (next === glass) return;
    glass = next;
    slot.toggleAttribute("data-scrolled", next);
  }
  // Leave room for keyboard navigation / scrollIntoView under the pinned area.
  const previousPadding = scroll.style.scrollPaddingTop;
  function measure() {
    const extra = inline?.offsetHeight || 0;
    const height = pin.offsetHeight + extra;
    if (!height) return;
    syncGlass();
    if (inline) slot.style.setProperty("--ml-search-height", extra + "px");
    scroll.style.scrollPaddingTop = (height + 16) + "px";
  }
  const observer = typeof ResizeObserver === "function" ? new ResizeObserver(measure) : null;
  observer?.observe(pin);
  if (inline) observer?.observe(inline, { box: "border-box" });
  // ResizeObserver sends an initial report after layout, before paint.
  if (!observer) measure();
  scroll.addEventListener("scroll", syncGlass, { passive: true });
  return () => {
    scroll.removeEventListener("scroll", syncGlass);
    observer?.disconnect();
    scroll.style.scrollPaddingTop = previousPadding;
    if (header) {
      delete header.dataset.mlHolidayPinned;
      delete header.dataset.mlHolidaySky;
    }
    if (row) delete row.dataset.mlHolidaySky;
    if (inline) {
      delete inline.dataset.mlHolidaySky;
      delete inline.dataset.mlHolidayInline;
      slot.style.removeProperty("--ml-search-height");
    }
    slot.removeAttribute("data-scrolled");
    slot.remove();
  };
}

export default memo(function WinterRide() {
  const { pathname } = useLocation();
  const [shown, setShown] = useState(inSeason);
  const active = shown && pathname === "/";
  const anchor = useRef(null);
  const [slot] = useState(() => typeof document === "undefined" ? null : document.createElement("div"));
  useLayoutEffect(() => {
    if (active && slot) return placeBanner(anchor.current, slot);
  }, [slot, active]);
  const banner = useRef(null);
  const snow = useRef(null);
  useEffect(() => {
    if (!christmas.enabled || !(start < end)) return;
    let timer;
    function sync() {
      clearTimeout(timer);
      const now = Date.now();
      setShown(inSeason());
      if (now < end) timer = setTimeout(sync, Math.min(2147483000, (now < start ? start : end) - now + 25));
    }
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);
  useEffect(() => {
    const el = banner.current;
    if (!active || !el) return;
    let onScreen = true;
    const update = () => {
      el.classList.toggle("ride-paused", !onScreen || document.hidden);
      snow.current?.classList.toggle("snow-paused", document.hidden);
    };
    const observer = typeof IntersectionObserver === "function" && new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      update();
    });
    if (observer) observer.observe(el);
    document.addEventListener("visibilitychange", update);
    update();
    return () => {
      if (observer) observer.disconnect();
      document.removeEventListener("visibilitychange", update);
    };
  }, [active]);
  if (!active) return null;
  return (
    <>
    {typeof document !== "undefined" && createPortal(
      <div ref={snow} aria-hidden="true" className="ml-live-snow" />, document.body
    )}
    <span hidden ref={anchor} />
    {slot && createPortal(
    <div ref={banner} style={{margin:0,borderRadius:0,width:"100%"}} className="ml-winter" role="img" aria-label="Happy Christmas from MLMLIVE">
      <img className="ml-sky" src={sky} alt="" />
      <img className="ml-ride" src={sleigh} alt="" />
      <div className="ml-wish"><span>✦ &nbsp; H A P P Y &nbsp; ✦</span>Christmas</div>
    </div>, slot)}
    </>
  );
});
