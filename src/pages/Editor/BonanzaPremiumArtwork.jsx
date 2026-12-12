import React, { useEffect, useMemo, useState } from "react";
import { Image, Rect, Text } from "react-konva";
import { contain } from "../../utils/achievementB.mjs";
import { fitLine, premiumLayout, premiumPortrait } from "./editorConfig/bonanzaPremium.mjs";
import normalUrl from "./fonts/bonanza/montserrat-latin-wght-normal.woff2";
import italicUrl from "./fonts/bonanza/montserrat-latin-wght-italic.woff2";

let fontRequest;
async function loadPosterFont() {
  const family = "BonanzaMontserrat";
  const faces = [
    new FontFace(family, 'url("' + normalUrl + '")', { weight: "100 900" }),
    new FontFace(family, 'url("' + italicUrl + '")', { weight: "100 900", style: "italic" }),
  ];
  await Promise.all(faces.map(face => face.load()));
  faces.forEach(face => document.fonts.add(face));
  return family;
}

// Use the same loaded face for measurement, preview and export.
export function useBonanzaFont(enabled) {
  const [family, setFamily] = useState(null);
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    fontRequest ??= loadPosterFont().catch(() => "Arial");
    fontRequest.then(name => { if (active) setFamily(name); });
    return () => { active = false; };
  }, [enabled]);
  return family;
}

function Line({ value, x, y, width, height, size, style, font = "Arial" }) {
  const fitted = useMemo(() => fitLine(value, width, height, size, style, font),
    [value, width, height, size, style, font]);
  return <Text {...fitted} x={x} y={y}
    fontFamily={font} fontStyle={style} align="center" verticalAlign="middle"
    wrap="none" fill="#111" listening={false} />;
}

function Portrait({ image, box, flipped, imageRef, onFlip }) {
  if (!image) return null;
  return <Image ref={imageRef} image={image} {...premiumPortrait(image, box, flipped)}
    listening={Boolean(onFlip)} onClick={onFlip} onTap={onFlip} />;
}

export default function BonanzaPremiumArtwork({
  right, plate, footer, portrait, promoter, name, city, promoterName,
  designation, mobile, days, family, font, portraitRef, promoterRef,
  portraitFlipped, promoterFlipped, onFlipPortrait, onFlipPromoter,
}) {
  const layout = premiumLayout(right, plate, footer);
  const { plate: badge, footer: band } = layout;
  const number = String(mobile || "").trim();
  return <>
    <Portrait image={portrait} box={layout.achiever} imageRef={portraitRef}
      flipped={portraitFlipped} onFlip={onFlipPortrait} />
    {days && <Image listening={false} image={days}
      {...contain(days, { x: right ? 162 : 117, y: 211, width: 41, height: 30 })} />}
    {family && <Image listening={false} image={family}
      {...contain(family, { x: right ? 203 : 94, y: 220, width: 23, height: 20 })} />}
    {plate && <>
      <Image image={plate} {...badge} offsetX={right ? badge.width : 0} scaleX={right ? -1 : 1} />
      <Line x={layout.plateTextX} y={badge.y + badge.height * 0.25} width={135} height={badge.height * 0.30}
        font={font} size={9.4} style="800" value={name?.toUpperCase()} />
      <Line x={layout.plateTextX} y={badge.y + badge.height * 0.53} width={135} height={badge.height * 0.20}
        font={font} size={6.65} style="italic 600" value={city && "CITY - " + city.toUpperCase()} />
    </>}
    <Rect {...band} fill="white" listening={false} />
    {footer && <Image image={footer} {...band} />}
    <Portrait image={promoter} box={layout.promoter} imageRef={promoterRef}
      flipped={promoterFlipped} onFlip={onFlipPromoter} />
    <Line x={layout.promoterTextX} y={band.y + band.height * 0.18} width={135} height={band.height * 0.39}
      font={font} size={9.25} style="800" value={promoterName} />
    <Line x={layout.promoterTextX} y={band.y + band.height * 0.55} width={135} height={band.height * 0.29}
      font={font} size={6.65} style="500" value={designation} />
    {number && <>
      <Line x={layout.phoneTextX} y={band.y + band.height * 0.32} width={59} height={band.height * 0.18}
        size={3.6} style="bold" value="CALL FOR ASSOCIATION" />
      <Line x={layout.phoneTextX} y={band.y + band.height * 0.49} width={59} height={band.height * 0.32}
        font={font} size={7.4} style="750" value={/^\d{10}$/.test(number) ? "+91" + number : number} />
    </>}
  </>;
}
