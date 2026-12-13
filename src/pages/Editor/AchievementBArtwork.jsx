import React from "react";
import { Group, Image, Text } from "react-konva";
import { achievementLayout, contain, ribbonAnchor } from "../../utils/achievementB.mjs";

function PlateLine({ text, box, size }) {
  const fontFamily = "Arial";
  const fontSize = React.useMemo(() => {
    const ctx = document.createElement("canvas").getContext("2d");
    ctx.font = `bold ${size}px ${fontFamily}`;
    return Math.min(size, size * box.width / Math.max(1, ctx.measureText(text).width));
  }, [text, box.width, size]);
  return <Text {...box} text={text} fill="white" fontFamily={fontFamily} fontStyle="bold"
    fontSize={fontSize} align="center" verticalAlign="middle" wrap="none" />;
}

export default function AchievementBArtwork({ right, name, city, flipped, onFlip, portrait, sample, sticker, title, prize }) {
  const boxes = achievementLayout(right);
  const box = boxes.portrait;
  // Fill the tall portrait slot for standing cutouts. Keep wide uploads intact.
  const fillSlot = portrait && (sample || portrait.width < portrait.height);
  const bounds = fillSlot ? box : contain(portrait, box, true);
  const scale = fillSlot ? Math.max(box.width / portrait.width, box.height / portrait.height) : 1;
  const crop = fillSlot ? { x: (portrait.width - box.width / scale) / 2, y: 0,
    width: box.width / scale, height: box.height / scale } : undefined;
  const stickerBounds = contain(sticker, boxes.sticker, true);
  const ribbon = React.useMemo(() => sticker && ribbonAnchor(sticker, stickerBounds),
    [sticker, stickerBounds.x, stickerBounds.y, stickerBounds.width, stickerBounds.height]);
  const portraitBounds = ribbon ? { ...bounds, y: ribbon.y - bounds.height } : bounds;
  const clipPortrait = ribbon ? ctx => {
    const { x, y, width } = portraitBounds;
    const shoulder = ribbon.y - Math.min(38, portraitBounds.height / 3);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + width, y);
    ctx.lineTo(x + width, shoulder);
    ctx.lineTo(Math.min(x + width, ribbon.right), ribbon.y);
    ctx.lineTo(Math.max(x, ribbon.left), ribbon.y);
    ctx.lineTo(x, shoulder);
    ctx.closePath();
  } : undefined;
  return <>
    {portrait && <Group clipFunc={clipPortrait}><Image image={portrait} {...portraitBounds} crop={crop} scaleX={flipped ? -1 : 1}
      offsetX={flipped ? bounds.width : 0} onTap={onFlip} onClick={onFlip} /></Group>}
    {sticker && <Image image={sticker} {...stickerBounds} />}
    <PlateLine box={boxes.name} text={name.toUpperCase()} size={10.5} />
    <PlateLine box={boxes.city} text={city.toUpperCase()} size={7} />
    {title && <Image image={title} {...contain(title, boxes.title)} />}
    {prize && <Image image={prize} {...contain(prize, boxes.prize)} />}
  </>;
}
