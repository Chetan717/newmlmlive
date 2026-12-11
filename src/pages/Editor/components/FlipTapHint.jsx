import GestureHand from "./GestureHand";
import React from "react";
import "./FlipTapHint.css";

/** Purely visual onboarding cue. pointer-events:none lets Konva receive taps. */
export default function FlipTapHint({ target, position, delayMs = 0, topf }) {
  if (!position) return null;
  const tpv = Number((position.y / 320) * 100);
  const topl = `${tpv + Number(topf)}`;
  return (
    <div
      className="mlmlive-flip-tap-hint"
      data-flip-hint={target}
      aria-hidden="true"
      style={{
        left: `${(position.x / 320) * 100}%`,
        top: `${topl}%`,
        "--flip-hint-delay": `${delayMs}ms`,
      }}
    >
      <span className="mlmlive-flip-tap-hint__ring" />
      <span className="mlmlive-flip-tap-hint__hand">
        <GestureHand flip />
      </span>
      <span className="mlmlive-flip-tap-hint__label">Tap to flip</span>
    </div>
  );
}
