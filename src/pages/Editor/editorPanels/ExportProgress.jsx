import React from "react";

const progressStyles = {
  recording: {
    title: "Recording Video",
    placeholder: "Preparing...",
    percentage: "text-[13px] font-bold text-accent tabular-nums",
    track: "w-full h-3 bg-muted/40 rounded-full overflow-hidden",
    bar: "h-full rounded-full transition-all duration-300",
    gradient: "linear-gradient(90deg, #2F80EA, #2F80EA, #2F80EA)",
  },
  music: {
    title: "Creating Video",
    placeholder: "Processing...",
    percentage: "text-[12px] font-bold text-accent tabular-nums",
    track: "w-full h-2.5 bg-muted/40 rounded-full overflow-hidden",
    bar: "h-full rounded-full transition-all duration-500",
    gradient: "linear-gradient(90deg, #2F80EA, #4f6fd0)",
  },
};

export default function ExportProgress({ mode, percent, label, logs }) {
  const recording = mode === "recording";
  const style = progressStyles[mode];
  return (
    <div className="fixed inset-0 z-[500] flex items-center justify-center bg-black/75 backdrop-blur-sm">
      <div className="relative bg-background dark:bg-[#141824] rounded-3xl p-7 w-[88vw] max-w-[380px] shadow-2xl border border-border">
        <div className="flex items-center justify-center mb-5">
          <div className="w-14 h-14 rounded-2xl bg-accent/10 border border-accent/20 flex items-center justify-center">
            {recording ? (
              <svg
                className="w-7 h-7 text-accent"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth="1.8"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M4 8h9a1 1 0 011 1v6a1 1 0 01-1 1H4a1 1 0 01-1-1V9a1 1 0 011-1z"
                />
              </svg>
            ) : (
              <svg
                className="w-7 h-7 text-accent animate-spin"
                fill="none"
                viewBox="0 0 24 24"
              >
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="3"
                />
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                />
              </svg>
            )}
          </div>
        </div>
        <h3 className="text-[16px] font-bold text-foreground text-center mb-1">{style.title}</h3>
        <p className="text-[12px] text-muted-foreground text-center mb-5">{label || style.placeholder}</p>
        <div className="space-y-2 mb-4">
          <div className="flex justify-between items-center">
            <span className="text-[11px] text-muted-foreground">Progress</span>
            <span className={style.percentage}>{percent}%</span>
          </div>
          <div className={style.track}>
            <div className={style.bar} style={{ width: `${percent}%`, background: style.gradient }} />
          </div>
          {recording && (
            <div className="flex justify-between px-0.5">
              {[0, 25, 50, 75, 100].map((mark) => (
                <span key={mark} className="text-[9px] text-muted-foreground/50 tabular-nums">{mark}%</span>
              ))}
            </div>
          )}
        </div>
        {recording && (
          <div className="flex items-center gap-2 bg-accent/5 border border-accent/15 rounded-2xl px-4 py-2.5 mb-1">
            <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse shrink-0" />
            <span className="text-[11px] text-foreground/80 font-medium">
              Recording canvas with animations
            </span>
          </div>
        )}
        {!recording && logs?.length > 0 && (
          <div className="bg-black/20 dark:bg-black/40 rounded-xl p-3 space-y-0.5 max-h-[60px] overflow-hidden">
            {logs.slice(-3).map((line, i) => (
              <p
                key={i}
                className="text-[10px] text-muted-foreground/60 font-mono truncate"
              >
                {line}
              </p>
            ))}
          </div>
        )}
        <p className="text-[10px] text-muted-foreground/50 text-center mt-3">Do not close this screen</p>
      </div>
    </div>
  );
}
