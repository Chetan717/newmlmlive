import { createPortal } from "react-dom";
import React, { memo, useLayoutEffect, useEffect, useRef, useState } from "react";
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

export default memo(function WinterRide() {
  const [shown, setShown] = useState(inSeason);
  const anchor = useRef(null);
  const [slot] = useState(() => typeof document === "undefined" ? null : document.createElement("div"));
  useLayoutEffect(() => {
    if (!shown || !slot) return;
    const home = anchor.current?.closest(".layout-scroll-container, .mlm-main-scroll-container");
    if (!home) return;
    const root = anchor.current.closest(".flex.flex-col.w-full.gap-3.relative") || home;
    const selector = 'input[placeholder^="Search templates" i],input[type="search"],button[aria-label*="search" i],a[href="/search"],[role="search"]';
    const field = root.querySelector(selector) || root.querySelector('input[type="text"]');
    const header = home.querySelector(":scope > header") ||
      home.parentElement?.querySelector(":scope > header");
    let search = field;
    if (!search) {
      search = Array.from(root.querySelectorAll('button,[role="button"]'))
        .find(el => /^search templates/i.test(el.textContent.trim()));
    }
    if (search) {
      while (search.parentElement && search.parentElement !== root &&
             !search.parentElement.contains(anchor.current) &&
             !search.parentElement.querySelector("section, [data-home-deck]")) {
        search = search.parentElement;
      }
    }
    const headerSearch = header?.querySelector(selector) || header?.querySelector("input,button[aria-label*='template' i]");
    let bar = header?.contains(search) || (!search && header) ? header : search;
    if (bar === header && headerSearch) {
      let row = headerSearch;
      while (row.parentElement && row.parentElement !== header) row = row.parentElement;
      if (row !== headerSearch && row.offsetWidth >= header.clientWidth * 0.94) bar = row;
    }
    const styled = bar && !bar.contains(anchor.current);
    if (styled) {
      bar.classList.add("ml-holiday-search");
      if (getComputedStyle(bar).position === "static") bar.classList.add("ml-holiday-relative");
    }
    slot.dataset.holidayHeader = "true";
    slot.style.cssText = "box-sizing:border-box;align-self:flex-start;flex:none;max-width:none;padding:0;margin:0;width:100%";
    if (styled && header?.contains(bar) && home.contains(header)) header.after(slot);
    else if (styled && home.contains(bar)) bar.after(slot);
    else if (styled) home.prepend(slot);
    else anchor.current.before(slot);
    // Use the actual scroll viewport, excluding the desktop sidebar and scrollbar.
    function fit() {
      const viewport = home.getBoundingClientRect();
      const offset = slot.getBoundingClientRect().left - (parseFloat(slot.style.marginLeft) || 0);
      const left = viewport.left + home.clientLeft - offset;
      slot.style.width = home.clientWidth + "px";
      slot.style.marginLeft = left + "px";
      if (styled) {
        const box = bar.getBoundingClientRect();
        bar.style.setProperty("--ml-x", (viewport.left + home.clientLeft - box.left) + "px");
        bar.style.setProperty("--ml-width", home.clientWidth + "px");
        const gap = Math.max(0, Math.min(30, slot.getBoundingClientRect().top - box.bottom));
        bar.style.setProperty("--ml-space", gap + "px");
      }
    }
    fit();
    const observer = typeof ResizeObserver === "function" && new ResizeObserver(fit);
    if (observer) {
      observer.observe(home);
      if (styled) observer.observe(bar);
      if (slot.parentElement !== home) observer.observe(slot.parentElement);
    }
    window.addEventListener("resize", fit);
    return () => {
      window.removeEventListener("resize", fit);
      if (observer) observer.disconnect();
      if (styled) {
        bar.classList.remove("ml-holiday-search", "ml-holiday-relative");
        for (const key of ["--ml-x","--ml-width","--ml-space"]) bar.style.removeProperty(key);
      }
      slot.remove();
    };
  }, [slot, shown]);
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
    if (!shown || !el) return;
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
  }, [shown]);
  if (!shown) return null;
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
