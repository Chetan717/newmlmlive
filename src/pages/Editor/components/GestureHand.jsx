import React from "react";

export default function GestureHand({ className = "", flip = false }) {
  return <span aria-hidden="true" className={`gesture-hand ${className}`}>{flip ? "☝🏻" : "👇🏻"}</span>;
}
