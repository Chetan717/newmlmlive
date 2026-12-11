import React, { useMemo } from "react";
import { Group, Image, Text } from "react-konva";
import { contain } from "../../utils/achievementB.mjs";

function BadgeLine({ text, y, height, width, size, color }) {
  const fontSize = useMemo(() => {
    const ctx = document.createElement("canvas").getContext("2d");
    ctx.font = `bold ${size}px Arial`;
    return Math.min(size, height * 0.88, size * width / Math.max(1, ctx.measureText(text).width));
  }, [text, width, height, size]);
  return <Text x={12} y={y} width={width} height={height} text={text}
    fontFamily="Arial" fontStyle="bold" fontSize={fontSize} fill={color}
    align="center" verticalAlign="middle" wrap="none" />;
}

export default function TrendingMotivationArtwork({
  right, photo, photoRef, flipped, onFlip, badge, name, designation, mobile,
}) {
  // Stage units are shared by preview and export. Mirror only the position.
  const width = 180;
  const height = 41; // Top edge at 1370px on the 1600px reference poster.
  const badgeX = right ? 320 - width : 0;
  const badgeY = 315 - height;
  const photoWidth = width - 18;
  const numberBandTop = height * 0.68;
  const numberInset = 1.3;
  const box = contain(photo, { x: badgeX + (width - photoWidth) / 2, y: 36,
    width: photoWidth, height: badgeY + 3 - 36 }, true);
  const textWidth = width - 24;
  const number = String(mobile || "").trim();
  const displayNumber = /^\d{10}$/.test(number) ? `+91${number}` : number;
  return <>
    {photo && <Image ref={photoRef} image={photo} {...box}
      scaleX={flipped ? -1 : 1} offsetX={flipped ? box.width : 0}
      onClick={onFlip} onTap={onFlip} />}
    {badge && <Group x={badgeX} y={badgeY} listening={false}>
      <Image image={badge} width={width} height={height} />
      <BadgeLine text={name} y={height * 0.04} height={height * 0.36}
        width={textWidth} size={9.6} color="white" />
      <BadgeLine text={designation} y={height * 0.40} height={height * 0.25}
        width={textWidth} size={7} color="white" />
      {displayNumber && <BadgeLine text={displayNumber} y={numberBandTop + numberInset} height={height - numberBandTop - 2 * numberInset}
        width={textWidth} size={10.5} color="#111" />}
    </Group>}
  </>;
}
