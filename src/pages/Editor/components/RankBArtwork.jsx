import React from "react";
import { Group, Image, Text, Rect } from "react-konva";
import { REEL_HEIGHT, STRIP_HEIGHT, rankBStripLayout } from "../rankB";

// All coordinates are in the same 320-wide design space as the existing editor.
// Fit each text line to its own reserved area, independent of the device width.
let metrics;
function Line({
  value,
  cx,
  cy,
  width,
  size,
  fill = "#fff",
  weight = "bold",
  family = "Montserrat",
  ...props
}) {
  const text = String(value ?? "")
    .trim()
    .replace(/\s+/g, " ");
  if (!text) return null;
  metrics ||= document.createElement("canvas").getContext("2d");
  metrics.font = `${weight} ${size}px ${family}, sans-serif`;
  const actual = metrics.measureText(text).width;
  const fontSize = Math.min(size, (size * (width - 1)) / Math.max(1, actual));
  return (
    <Text
      x={cx - width / 2}
      y={cy - size * 0.72}
      width={width}
      height={size * 1.44}
      text={text}
      align="center"
      verticalAlign="middle"
      wrap="none"
      fontStyle={weight}
      fontSize={fontSize}
      fill={fill}
      fontFamily={family}
      listening={false}
      {...props}
    />
  );
}

function Art({ image, x, y, width, height }) {
  if (!image?.width || !image?.height) return null;
  const scale = Math.min(width / image.width, height / image.height);
  const w = image.width * scale,
    h = image.height * scale;
  return (
    <Image
      image={image}
      x={x + (width - w) / 2}
      y={y + (height - h) / 2}
      width={w}
      height={h}
      listening={false}
    />
  );
}

// Compare the two ends of the embedded strip once, after CORS-safe decoding.
// On phone-panel artwork the light block is on the achiever side; the trophy
// artwork has the light block opposite the achiever. No filename or color key.
export function readRankBFooter(image, right) {
  const fallback = { phonePanel: false, ink: "#111" };
  if (!image) return fallback;
  try {
    const w = image.videoWidth || image.naturalWidth || image.width;
    const h = image.videoHeight || image.naturalHeight || image.height;
    if (!w || !h) return fallback;
    const tile = document.createElement("canvas");
    tile.width = 48;
    tile.height = 4;
    const ctx = tile.getContext("2d");
    ctx.drawImage(image, 0, h * 0.95, w, h * 0.04, 0, 0, 48, 4);
    const pixels = ctx.getImageData(0, 0, 48, 4).data;
    function light(from, to) {
      let sum = 0;
      for (let y = 0; y < 4; y++)
        for (let x = from; x < to; x++) {
          const i = (y * 48 + (right ? 47 - x : x)) * 4;
          sum += pixels[i] * 0.213 + pixels[i + 1] * 0.715 + pixels[i + 2] * 0.072;
        }
      return sum / (4 * (to - from));
    }
    const panel = light(6, 13),
      field = light(23, 32);
    return rankBStripLayout(panel, field);
  } catch {
    return fallback;
  }
}

export function RankBFooter({
  mode,
  reel,
  right,
  strip,
  layout,
  color,
  company,
  name,
  detail,
  mobile,
  photo,
  photoRef,
  flipped,
  onFlip,
}) {
  const onlyCompany = mode === "company";
  const panel = reel && layout.phonePanel;
  const ink = reel || mode === "original" ? layout.ink : color === "white" ? "#fff" : "#000";
  const bottom = reel ? REEL_HEIGHT : 320;
  const y = bottom - STRIP_HEIGHT;
  const mirror = (x) => (right ? 320 - x : x);
  const center = mirror(panel ? 155 : 179);
  const scaleX = (right ? -1 : 1) * (flipped ? -1 : 1);
  const pw = 90,
    ph = 110;
  const showPhone = !!mobile;
  return (
    <Group name="rank-b-footer">
      {!reel && strip && (
        <Image image={strip} listening={false} x={0} y={y} width={320} height={STRIP_HEIGHT} />
      )}
      {onlyCompany ? (
        <Line
          name="company-only"
          value={company}
          cx={mirror(panel ? 218 : 224)}
          cy={y + 18}
          width={panel ? 184 : 173}
          size={13}
          fill={ink}
        />
      ) : (
        <>
          {photo && (
            <Image
              name="promoter-photo"
              ref={photoRef}
              image={photo}
              width={pw}
              height={ph}
              x={right ? 0 : 320 - pw}
              y={bottom - ph}
              scaleX={scaleX}
              offsetX={scaleX < 0 ? pw : 0}
              onClick={onFlip}
              onTap={onFlip}
            />
          )}
          <Line
            name="promoter-name"
            value={name}
            cx={center}
            cy={y + (panel || !showPhone ? 12 : 7.5)}
            width={panel ? 109 : 97}
            size={panel ? 8.8 : 7.7}
            family="Georgia"
            fill={ink}
          />
          <Line
            value={detail}
            cx={center}
            cy={y + (panel || !showPhone ? 23 : 16.5)}
            width={panel ? 108 : 96}
            size={panel ? 6.2 : 5.3}
            fill={ink}
          />
          {showPhone &&
            (panel ? (
              <>
                <Line
                  value="CALL FOR ASSOCIATION"
                  cx={mirror(65)}
                  cy={y + 13}
                  width={66}
                  size={4}
                  fill="#111"
                />
                <Line value={mobile} cx={mirror(65)} cy={y + 22} width={65} size={6.5} fill="#111" />
              </>
            ) : (
              <>
                <Rect x={center - 39} y={y + 21.5} width={78} height={0.35} fill={ink} opacity={0.55} />
                <Line value={mobile} cx={center} cy={y + 28} width={91} size={7.1} fill={ink} />
              </>
            ))}
        </>
      )}
    </Group>
  );
}

export function RankBReelBody({
  right,
  layout,
  achiever,
  city,
  photo,
  photoRef,
  attrs,
  onFlip,
  badge,
  rank,
  trip,
  tripDetail,
  amount,
  digits,
  GoldenAmount,
  computeWidth,
}) {
  const panel = layout.phonePanel;
  const mirror = (x, w = 0) => (right ? 320 - x - w : x);
  const bodyCenter = panel ? 160 : mirror(168);
  const rate = computeWidth(amount, 1, 0);
  const amountWidth = panel && trip ? 145 : 176;
  const dh = Math.min(30, amountWidth / Math.max(1, rate));
  const amountCenter = mirror(panel && trip ? 84 : 95);
  const amountX = amountCenter - (rate * dh) / 2;
  return (
    <Group name="rank-b-reel">
      <Line
        value={achiever}
        cx={bodyCenter}
        cy={panel ? 193 : 198}
        width={panel ? 255 : 275}
        size={panel ? 17 : 20}
        family={panel ? "Georgia" : "Montserrat"}
      />
      <Line
        value={city ? "CITY - " + city : ""}
        cx={bodyCenter}
        cy={panel ? 211 : 219}
        width={255}
        size={12}
      />
      {photo && (
        <Image name="achiever" ref={photoRef} image={photo} {...attrs} onTap={onFlip} onClick={onFlip} />
      )}
      <Art image={rank} x={mirror(154, 155)} y={300} width={155} height={75} />
      {tripDetail && <Art image={tripDetail} x={mirror(133, 184)} y={432} width={184} height={23} />}
      {badge && <Image image={badge} x={mirror(0, 200)} y={470} width={200} height={60} listening={false} />}
      {trip && <Art image={trip} x={mirror(panel ? 152 : 185, 72)} y={450} width={72} height={80} />}
      {amount && (
        <GoldenAmount
          amountText={amount}
          digitImageMap={digits}
          startX={amountX}
          y={507 - dh / 2}
          digitHeight={dh}
          spacing={0}
        />
      )}
    </Group>
  );
}
