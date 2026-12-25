import { createPortal } from "react-dom";
import React, { memo, useLayoutEffect, useEffect, useRef, useState } from "react";
import { christmas } from "./christmas";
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
    const field = root.querySelector('input[placeholder="Search templates..."],input[type="search"],input[type="text"],button[aria-label*="search" i],a[href="/search"]');
    let search = field?.closest(".px-1") || field;
    if (search && !field.closest(".px-1")) {
      while (search.parentElement && search.parentElement !== root && !search.parentElement.contains(anchor.current)) {
        search = search.parentElement;
      }
    }
    slot.dataset.holidayHeader = "true";
    slot.style.cssText = "box-sizing:border-box;align-self:flex-start;flex:none;max-width:none;padding:0;margin:0;width:100%";
    if (search && !search.contains(anchor.current)) search.after(slot);
    else anchor.current.before(slot);
    // Use the actual scroll viewport, excluding the desktop sidebar and scrollbar.
    function fit() {
      const viewport = home.getBoundingClientRect();
      const offset = slot.getBoundingClientRect().left - (parseFloat(slot.style.marginLeft) || 0);
      const left = viewport.left + home.clientLeft - offset;
      slot.style.width = home.clientWidth + "px";
      slot.style.marginLeft = left + "px";
    }
    fit();
    const observer = typeof ResizeObserver === "function" && new ResizeObserver(fit);
    if (observer) {
      observer.observe(home);
      if (slot.parentElement !== home) observer.observe(slot.parentElement);
    }
    window.addEventListener("resize", fit);
    return () => {
      window.removeEventListener("resize", fit);
      if (observer) observer.disconnect();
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
