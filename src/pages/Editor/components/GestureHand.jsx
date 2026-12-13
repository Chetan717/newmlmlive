import React, { useId } from "react";

// Back of a right hand. The index presses straight down, independently of the curled fingers.
// Every visible hint needs its own SVG paint IDs, even when two photos overlap.
export default function GestureHand({ className = "" }) {
  const prefix = useId().replace(/:/g, "");
  const paint = part => `url(#${prefix}-${part})`;
  return (
    <span aria-hidden="true" className={`gesture-hand ${className}`}>
      <svg viewBox="0 0 112 160" focusable="false" fill="none">
        <defs>
          <linearGradient id={prefix + "-palm"} x1="12%" y1="82%" x2="92%" y2="38%">
            <stop stopColor="#aeb5c0" />
            <stop offset=".22" stopColor="#dee2e8" />
            <stop offset=".54" stopColor="#f6f7f9" />
            <stop offset=".86" stopColor="#fff" />
            <stop offset="1" stopColor="#e1e5e9" />
          </linearGradient>
          <linearGradient id={prefix + "-index"} gradientUnits="userSpaceOnUse" x1="22" y1="40" x2="46" y2="40">
            <stop stopColor="#aab0bb" />
            <stop offset=".24" stopColor="#e8ecf2" />
            <stop offset=".65" stopColor="#fff" />
            <stop offset="1" stopColor="#d4dae3" />
          </linearGradient>
          <linearGradient id={prefix + "-thumb"} x1="0%" y1="40%" x2="100%" y2="65%">
            <stop stopColor="#eef0f4" />
            <stop offset=".43" stopColor="#cbd0da" />
            <stop offset="1" stopColor="#8b94a5" />
          </linearGradient>
        </defs>
        <circle className="gesture-hand__pulse" cx="34" cy="13" r="32" stroke="white" strokeWidth="5" />
        <g className="gesture-hand__palm" stroke="#616b7c" strokeWidth="1.6" strokeLinejoin="round">
          <path fill={paint("thumb")} d="M26 64Q9 61 6 73L3 91Q1 104 21 117L36 101Z" />
          <path d="M9 71Q13 73 19 74M6 86Q9 84 14 86" opacity=".28" />
          <path fill={paint("palm")} d="M23 57Q28 46 43 45Q56 42 63 51Q75 49 82 60C93 59 102 68 101 81L98 108C96 121 86 129 85 140L85 154Q58 161 29 154L29 139C29 128 20 122 16 111C11 97 13 84 19 71Z" />
          <g className="gesture-hand__index">
            <path fill={paint("index")} d="M19 73Q22 63 22 52L23 16C23 -2 45 -2 45 16L46 52Q46 59 49 64" />
            <path fill="#fff" stroke="#b4bcc8" strokeWidth="1" d="M27 10Q34 5 41 10L41 18Q34 21 27 18Z" />
            <path d="M26 27Q34 25 42 27M25 45Q34 43 43 45M28 49Q34 48 40 49" opacity=".22" />
          </g>
          <path strokeWidth="3" strokeLinecap="round" opacity=".23" d="M63 51L64 65M82 60L82 73" />
          <path strokeWidth="2" strokeLinecap="round" opacity=".12" d="M40 72Q41 85 44 98M64 76Q64 85 62 93" />
          <path stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity=".7" d="M23 76Q18 88 20 99M49 49Q55 48 59 53M68 55Q74 55 78 61M87 65Q93 66 96 75" />
        </g>
      </svg>
    </span>
  );
}
