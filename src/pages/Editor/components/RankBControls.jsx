import React, { useRef } from "react";
import { swipeStep } from "../rankB";

const labels = { profile: "Profile", original: "Original", company: "Company" };
// Separate DOM controls so captions, dots and the swipe cue cannot enter the file.
export function FooterSwipe({ index, modes, onChange, right, onFlip, reel, disabled }) {
  const start = useRef(null);
  return (
    <div
      aria-hidden="true"
      data-rankb-swipe=""
      className="absolute inset-x-0 bottom-0 z-[16] select-none"
      style={{
        touchAction: "none",
        cursor: "ew-resize",
        height: reel ? "max(36px, 6.25%)" : "max(38px, 11.11%)",
      }}
      onPointerDown={(e) => {
        if (disabled || !e.isPrimary || e.button !== 0) return;
        start.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerCancel={() => {
        start.current = null;
      }}
      onPointerUp={(e) => {
        const p = start.current;
        if (!p || p.id !== e.pointerId || disabled) return;
        start.current = null;
        const rect = e.currentTarget.getBoundingClientRect();
        const dx = e.clientX - p.x,
          dy = e.clientY - p.y;
        const direction = swipeStep(dx, dy, rect.width);
        if (direction) onChange((index + direction + modes.length) % modes.length);
        else if (Math.hypot(dx, dy) < 7 && modes[index] !== "company") {
          const x = (e.clientX - rect.left) / rect.width;
          if (right ? x < 0.28 : x > 0.72) onFlip();
        }
      }}
    />
  );
}

export function FooterDots({ index, modes, onChange, disabled }) {
  return (
    <div role="group" aria-label="Swipe footer" className="mx-auto mt-1 flex w-fit items-center gap-1">
      {modes.map((mode, i) => (
        <button
          key={mode}
          type="button"
          disabled={disabled}
          onClick={() => onChange(i)}
          aria-label={labels[mode] + " footer"}
          aria-pressed={index === i}
          className="flex h-7 items-center justify-center gap-1 rounded-full px-2 text-[11px] font-semibold text-slate-500 aria-pressed:bg-blue-50 aria-pressed:text-blue-700 dark:text-slate-300 dark:aria-pressed:bg-blue-950 dark:aria-pressed:text-blue-300"
        >
          <span
            aria-hidden="true"
            className={
              index === i ? "h-1.5 w-3 rounded-full bg-blue-500" : "h-1.5 w-1.5 rounded-full bg-slate-300"
            }
          />
          {labels[mode]}
        </button>
      ))}
    </div>
  );
}
