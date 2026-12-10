import React from "react";
import { Image, Text } from "react-konva";
import { AMOUNT_GLYPHS } from "../editorConfig/canvasAssets.js";

function tokenAspect(token) {
  return AMOUNT_GLYPHS.symbolAspects[token] ?? AMOUNT_GLYPHS.digitAspect;
}

export default function GoldenAmountImages({
  amountText,
  digitImageMap,
  stageWidth,
  startX,
  y,
  digitHeight,
  spacing = AMOUNT_GLYPHS.spacing,
  onTap,
}) {
  // Slash and dash share one graphic.
  const tokens = String(amountText || "").match(/\/-|./g) || [];
  const totalWidth = tokens.reduce(
    (width, token, index) =>
      width + digitHeight * tokenAspect(token) + (index < tokens.length - 1 ? spacing : 0),
    0,
  );
  let nextX = Math.max(0, Math.min(startX, stageWidth - totalWidth - AMOUNT_GLYPHS.rightInset));

  const nodes = tokens.map((token, index) => {
    const x = nextX;
    const width = digitHeight * tokenAspect(token);
    nextX += width + spacing;

    const comma = token === ",";
    const tokenY = y + (comma ? digitHeight * AMOUNT_GLYPHS.commaOffsetY : 0);
    const key = `amount-${index}-${token}`;
    const image = digitImageMap[token];
    if (image) {
      return (
        <Image
          key={key}
          image={image}
          x={x}
          y={tokenY}
          width={width}
          height={comma ? digitHeight * AMOUNT_GLYPHS.commaHeight : digitHeight}
          onClick={onTap}
          onTap={onTap}
        />
      );
    }
    return (
      <Text
        key={key}
        fontFamily={AMOUNT_GLYPHS.fallbackFontFamily}
        x={x}
        y={tokenY}
        text={token}
        fontSize={digitHeight * AMOUNT_GLYPHS.fallbackFontScale}
        fill={AMOUNT_GLYPHS.fallbackColor}
        fontStyle={AMOUNT_GLYPHS.fallbackFontStyle}
        onClick={onTap}
        onTap={onTap}
      />
    );
  });

  return <>{nodes}</>;
}
