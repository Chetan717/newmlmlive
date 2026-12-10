import React from "react";
import { AMOUNT_GRADIENT_OPTIONS } from "../editorConfig/amountStyles.js";

export default function AmountStylePicker({ amountPatternId, onSelect, onClose }) {
  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(0,0,0,0.55)",
        zIndex: 1000,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
      onClick={onClose}
    >
      <div
        style={{
          background: "var(--overlay)",
          color: "var(--overlay-foreground)",
          border: "1px solid var(--border)",
          borderRadius: 24,
          padding: 20,
          width: "92%",
          maxWidth: 420,
          boxShadow: "0 12px 40px rgba(0,0,0,0.18)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: 14,
          }}
        >
          <div style={{ fontSize: 16, fontWeight: 700 }}>
            Amount Graphics
          </div>
          <button
            onClick={onClose}
            style={{
              border: "none",
              background: "transparent",
              fontSize: 22,
              cursor: "pointer",
              color: "var(--muted-foreground)",
            }}
          >
            ×
          </button>
        </div>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
            gap: 12,
          }}
        >
          {AMOUNT_GRADIENT_OPTIONS.map((option) => (
            <button
              key={option.id}
              type="button"
              onClick={() => {
                onSelect(option.id);
                onClose();
              }}
              style={{
                cursor: "pointer",
                border:
                  option.id === amountPatternId
                    ? "2px solid #2563eb"
                    : "1px solid var(--border)",
                borderRadius: 16,
                padding: 10,
                background: "var(--surface-secondary)",
                color: "var(--surface-secondary-foreground)",
                textAlign: "left",
              }}
            >
              <div
                style={{
                  width: "100%",
                  height: 70,
                  borderRadius: 14,
                  background: option.preview,
                  overflow: "hidden",
                  boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.16)",
                }}
              />
              <div
                style={{
                  marginTop: 10,
                  fontSize: 13,
                  fontWeight: 600,
                  color: "var(--surface-secondary-foreground)",
                }}
              >
                {option.name}
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
