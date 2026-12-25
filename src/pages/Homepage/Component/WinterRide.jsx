import { createPortal } from "react-dom";
import React, { memo, useEffect, useRef, useState } from "react";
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
    <div ref={banner} className="ml-winter" role="img" aria-label="Merry Christmas from MLMLIVE">
      <img className="ml-sky" src={sky} alt="" />
      <img className="ml-ride" src={sleigh} alt="" />
      <div className="ml-wish"><span>✦ &nbsp; M E R R Y &nbsp; ✦</span>Christmas</div>
    </div>
    </>
  );
});
