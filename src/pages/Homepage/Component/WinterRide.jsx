import { createPortal } from "react-dom";
import React, {
  memo, useCallback, useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore,
} from "react";
import { useLocation } from "react-router";
import { popupVisit } from "../../../services/popupVisit";
import { newYear, playFireworks } from "./christmas";
import "./holidayHeader.css";
import sky from "./winterSky.svg";

const start = Date.parse(newYear.from);
const end = Date.parse(newYear.until);
function inSeason(now = Date.now()) {
  return newYear.enabled && now >= start && now < end;
}

// Shared by Home remounts, never persisted across app launches.
let greetedVisit = -1;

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

// Shared artwork keeps the same gold lettering on Android, iOS and desktop.
const digits = [
  "M4 135V124C28 101 64 68 64 36C64 20 57 11 43 11C32 11 23 17 20 24C28 26 31 30 31 38C31 46 25 52 17 52C8 52 3 45 3 36C3 17 23 2 49 2C76 2 94 15 94 37C94 61 73 77 25 112H68Q83 112 88 95L96 96L90 135Z",
  "M52 2C84 2 102 31 102 70S84 138 52 138S2 109 2 70S20 2 52 2ZM52 11C36 11 32 33 32 70S36 129 52 129S72 107 72 70S68 11 52 11Z",
  "M8 5H96V14C72 59 59 94 59 121C59 133 51 138 42 138S27 132 27 122C27 105 42 83 81 28H32C18 28 14 33 9 48L1 47Z",
];
function YearMark() {
  const id = useId();
  const shapes = (
    <>
      <path d={digits[0]} />
      <path transform="translate(106)" d={digits[1]} clipRule="evenodd" />
      <path transform="translate(218)" d={digits[0]} />
      <path transform="translate(322)" d={digits[2]} />
    </>
  );
  return (
    <svg className="mlny-year" viewBox="-2 -3 424 149" aria-hidden="true">
      <defs>
        <linearGradient id={id + "foil"} x1="0" x2="0" y1="0" y2="1">
          <stop stopColor="#fffade" />
          <stop offset=".14" stopColor="#fff1a5" />
          <stop offset=".42" stopColor="#ffc344" />
          <stop offset=".5" stopColor="#ffe68a" />
          <stop offset=".73" stopColor="#ffce4b" />
          <stop offset=".94" stopColor="#ee8d11" />
          <stop offset="1" stopColor="#ffcb52" />
        </linearGradient>
        <linearGradient id={id + "light"}>
          <stop stopColor="white" stopOpacity="0" />
          <stop offset=".5" stopColor="#ffffed" stopOpacity=".95" />
          <stop offset="1" stopColor="white" stopOpacity="0" />
        </linearGradient>
        <g id={id + "shape"} fillRule="evenodd">
          {shapes}
        </g>
        <clipPath id={id + "clip"}>
          {shapes}
        </clipPath>
      </defs>
      <use href={"#" + id + "shape"} y="4" fill="#9f520c" />
      <use href={"#" + id + "shape"} fill={"url(#" + id + "foil)"}
        stroke="#ffe29a" strokeWidth="1.35" />
      <g clipPath={"url(#" + id + "clip)"}>
        <path className="mlny-shine" d="M-94 0H-16L-79 144H-157Z" fill={"url(#" + id + "light)"} />
      </g>
    </svg>
  );
}

function Popper({ mirror }) {
  return (
    <svg aria-hidden="true" className={"mlny-popper" + (mirror ? " mlny-mirror" : "")}
      viewBox="0 0 68 68" fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path fill="#ffc038" stroke="#ffe486" strokeWidth="1.5" d="M3 64L13 27L42 54Z" />
      <path d="M4 63L33 45L42 54Z" fill="#ec7215" />
      <path d="M7 49L19 59L26 57L9 41ZM11 35L33 56L39 54L13 28Z" fill="#ec3752" />
      <path d="M6 56L13 33" stroke="#fff3aa" strokeWidth="2.7" />
      <ellipse cx="28" cy="40" rx="20" ry="7" transform="rotate(43 28 40)"
        fill="#8d284a" stroke="#ffda64" strokeWidth="2.4" />
      <g strokeWidth="4.5">
        <path d="M25 35C36 22 14 24 20 14S35 18 31 5" stroke="#ff536f" />
        <path d="M32 40C41 30 52 48 53 34S65 32 64 21" stroke="#52ddf7" />
        <path d="M32 32Q39 18 47 20T55 7" stroke="#ffdf57" />
      </g>
      <path fill="#fff7a6" d="M42 1L44 7L50 9L44 11L42 17L40 11L34 9L40 7ZM55 41L57 46L62 48L57 50L55 55L53 50L48 48L53 46Z" />
      <path d="M45 27l1 1M61 59l1 2M7 18l2 2" stroke="#ff6683" strokeWidth="5" />
      <path d="M9 6l1-1M39 51l1-1" stroke="#59e9ff" strokeWidth="5" />
    </svg>
  );
}

function OpeningGreeting({ dismiss, onIntroChange }) {
  const canvas = useRef(null);
  const skip = useRef(null);
  const dialog = useRef(null);
  useLayoutEffect(() => {
    const previousFocus = document.activeElement;
    onIntroChange?.(true);
    dialog.current?.focus({ preventScroll: true });
    const timer = window.setTimeout(dismiss, newYear.duration);
    const close = (event) => {
      event.preventDefault();
      event.stopImmediatePropagation();
      dismiss();
    };
    const keyboard = (event) => {
      if (event.key === "Escape") close(event);
      if (event.key === "Tab") {
        event.preventDefault();
        skip.current?.focus({ preventScroll: true });
      }
    };
    document.addEventListener("keydown", keyboard, true);
    window.addEventListener("webviewBackPressed", close, true);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("keydown", keyboard, true);
      window.removeEventListener("webviewBackPressed", close, true);
      onIntroChange?.(false);
      if (previousFocus?.isConnected) previousFocus.focus?.({ preventScroll: true });
    };
  }, [dismiss, onIntroChange]);
  useEffect(() => playFireworks(canvas.current), []);
  return createPortal(
    <div ref={dialog} tabIndex={-1} className="mlny-intro" role="dialog" aria-modal="true"
      aria-label="Happy New Year 2027 from MLMLIVE" aria-describedby="mlny-message"
      style={{ "--mlny-duration": newYear.duration + "ms" }}>
      <canvas aria-hidden="true" ref={canvas} />
      <button ref={skip} className="mlny-skip" type="button" onClick={dismiss}>
        <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none">
          <path d="M3 3L13 13M3 13L13 3" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
        </svg>
        Skip Animation
      </button>
      <div className="mlny-greeting">
        <div className="mlny-title" aria-hidden="true">
          <span><Popper />HAPPY NEW</span>
          <span>YEAR<Popper mirror /></span>
        </div>
        <YearMark />
        <div className="mlny-rule" aria-hidden="true"><i /></div>
        <p id="mlny-message">Wishing you success, happiness &amp; prosperity</p>
      </div>
      <div className="mlny-stars" aria-hidden="true"><i /><i /><i /><i /><i /><i /></div>
    </div>, document.body
  );
}

export default memo(function WinterRide({ onIntroChange }) {
  const { pathname } = useLocation();
  const visit = useSyncExternalStore(popupVisit.subscribe, popupVisit.current, popupVisit.current);
  const [shown, setShown] = useState(inSeason);
  const [foreground, setForeground] = useState(() => typeof document !== "undefined" && !document.hidden);
  const [introVisit, setIntroVisit] = useState(null);
  const active = shown && pathname === "/";
  const playing = active && foreground && introVisit === visit;
  const dismiss = useCallback(() => setIntroVisit(null), []);
  const anchor = useRef(null);
  const [slot] = useState(() => typeof document === "undefined" ? null : document.createElement("div"));

  useLayoutEffect(() => {
    if (active && slot) return placeBanner(anchor.current, slot);
  }, [slot, active]);

  useEffect(() => {
    if (!newYear.enabled || !(start < end)) return;
    let timer;
    function sync() {
      clearTimeout(timer);
      const now = Date.now();
      setShown(inSeason(now));
      setForeground(!document.hidden);
      if (now < end) {
        timer = window.setTimeout(sync, Math.min(2147483000, (now < start ? start : end) - now));
      }
    }
    sync();
    document.addEventListener("visibilitychange", sync);
    window.addEventListener("pageshow", sync);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", sync);
      window.removeEventListener("pageshow", sync);
    };
  }, []);

  useLayoutEffect(() => {
    if (!active || !foreground) {
      dismiss();
      return;
    }
    if (greetedVisit !== visit && inSeason()) {
      greetedVisit = visit;
      setIntroVisit(visit);
    }
  }, [active, foreground, visit, dismiss]);

  if (!active || !slot) return null;
  return (
    <>
      <span hidden ref={anchor} />
      {createPortal(
        <div className="mlny-banner" role="img" aria-label="Happy New Year 2027 from MLMLIVE"
          data-opening={playing || undefined} data-paused={!foreground || undefined}>
          <img className="mlny-sky" src={sky} alt="" />
          <div className="mlny-banner-type">
            <div className="mlny-headline">Happy New Year</div>
            <YearMark />
          </div>
          <div className="mlny-stars" aria-hidden="true"><i /><i /><i /><i /><i /><i /></div>
        </div>, slot
      )}
      {playing && <OpeningGreeting key={visit} dismiss={dismiss} onIntroChange={onIntroChange} />}
    </>
  );
});
