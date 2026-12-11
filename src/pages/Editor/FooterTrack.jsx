import React, { useEffect, useRef, useState } from "react";
import { Group } from "react-konva";
import useTemplateCanvasImage from "../../hooks/useTemplateCanvasImage";
import { adjacentFooter, resolveFooterSwipe } from "./editorConfig/footerSwipeTypes.mjs";
import "./footerSwipe.css";

export function FooterDots({ frames, index, select }) {
  return <div className="footer-dots" role="group" aria-label="Footer designs">
    {frames.map((frame, i) => <button type="button" key={frame.id}
      aria-label={`Footer ${i + 1} of ${frames.length}`} aria-pressed={i === index}
      onClick={() => select(frame)}><span /></button>)}
  </div>;
}

// Only this small Konva subtree re-renders while dragging.
export function FooterTrack({ container, width, height, startY, frames, index, select,
  suppressTap, onSwipe, currentImage, children }) {
  const [offset, setOffset] = useState(0);
  const direction = offset < 0 ? 1 : -1;
  const adjacent = adjacentFooter(index, direction, frames.length);
  const next = adjacentFooter(index, 1, frames.length);
  const previous = adjacentFooter(index, -1, frames.length);
  const [nextImage] = useTemplateCanvasImage(frames[next].value);
  const [previousImage] = useTemplateCanvasImage(previous === next ? "" : frames[previous].value);
  const incoming = adjacent === next ? nextImage : previousImage;
  const actions = useRef(null);
  actions.current = { select, onSwipe };

  useEffect(() => {
    const el = container.current;
    let drag = null, animation = 0;
    const reset = () => {
      cancelAnimationFrame(animation);
      animation = 0;
      drag = null;
      setOffset(0);
    };
    function down(e) {
      if (!e.isPrimary || e.button !== 0 || animation) return;
      const rect = el.getBoundingClientRect();
      if ((e.clientY - rect.top) / rect.height * height < startY) return;
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, width: rect.width, active: false };
    }
    function move(e) {
      if (e.pointerId !== drag?.id) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.active) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 8) return;
        if (Math.abs(dy) >= Math.abs(dx)) return reset();
        drag.active = true;
        el.setPointerCapture(e.pointerId);
      }
      suppressTap.current = performance.now() + 500;
      setOffset(width * Math.max(-1, Math.min(1, dx / drag.width)));
    }
    function up(e) {
      if (e.pointerId !== drag?.id) return;
      if (!drag.active) return reset();
      suppressTap.current = performance.now() + 500;
      const dx = e.clientX - drag.x;
      const step = resolveFooterSwipe(dx, e.clientY - drag.y, drag.width);
      const from = width * Math.max(-1, Math.min(1, dx / drag.width));
      const to = -step * width;
      drag = null;
      const start = performance.now();
      const duration = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 135;
      function settle(now) {
        const t = duration ? Math.min(1, (now - start) / duration) : 1;
        if (t < 1) {
          setOffset(to + (from - to) * (1 - t) ** 3);
          animation = requestAnimationFrame(settle);
        } else {
          reset();
          if (step) {
            actions.current.select(frames[adjacentFooter(index, step, frames.length)]);
            actions.current.onSwipe();
          }
        }
      }
      animation = requestAnimationFrame(settle);
    }
    function cancel(e) { if (drag?.id === e.pointerId) reset(); }
    el.addEventListener("pointerdown", down, true);
    window.addEventListener("pointermove", move, true);
    window.addEventListener("pointerup", up, true);
    window.addEventListener("pointercancel", cancel, true);
    window.addEventListener("blur", reset);
    return () => {
      cancelAnimationFrame(animation);
      el.removeEventListener("pointerdown", down, true);
      window.removeEventListener("pointermove", move, true);
      window.removeEventListener("pointerup", up, true);
      window.removeEventListener("pointercancel", cancel, true);
      window.removeEventListener("blur", reset);
    };
  }, [container, frames, height, index, startY, suppressTap, width]);

  return <>
    <Group x={offset} clipWidth={width} clipHeight={height}>{children(currentImage, true)}</Group>
    {offset !== 0 && <Group x={offset + direction * width} listening={false}
      clipWidth={width} clipHeight={height}>{children(incoming, false)}</Group>}
  </>;
}
