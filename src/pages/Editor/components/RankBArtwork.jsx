import React from "react";
import { Group, Image, Text, Rect } from "react-konva";
import { REEL_RATIO, fitIncome, footerInk } from "../rankB";
import { AMOUNT_GLYPHS } from "../editorConfig/canvasAssets";
import GoldenAmountImages from "../editorPanels/GoldenAmountImages";

let measure;
function Line({name, value, cx, cy, width, size, ink = "#fff", outline, family = "Arial", weight = "bold"}) {
  const text = String(value ?? "").trim().replace(/\s+/g, " ");
  if (!text) return null;
  measure ||= document.createElement("canvas").getContext("2d");
  measure.font = `${weight} ${size}px ${family}`;
  const fontSize = size * Math.min(1, (width - 6) / Math.max(1,measure.measureText(text).width));
  return <Text name={name} text={text} x={cx-width/2} y={cy-size*.7} width={width} height={size*1.4}
    align="center" verticalAlign="middle" wrap="none" fontFamily={family} fontSize={fontSize}
    fontStyle={weight} fill={ink} listening={false}
    stroke={outline} strokeWidth={outline ? Math.max(1.8,fontSize*.115) : 0}
    fillAfterStrokeEnabled={true} lineJoin="round"/>;
}

// Detect cream "Best Wishes" panels separately from the printed phone frame.
// Sampling one row of small patches never requires a second download.
export function readRankBFooter(image, right) {
  const fallback = { wishes:false, ink:"#fff", companyX:right ? 328 : 752 };
  const w = image?.videoWidth || image?.naturalWidth || image?.width;
  const h = image?.videoHeight || image?.naturalHeight || image?.height;
  if (!w || !h) return fallback;
  try {
    const c = document.createElement("canvas");
    c.width = 54; c.height = 6;
    const ctx = c.getContext("2d");
    ctx.drawImage(image, 0,h-Math.min(h, w/9),w,Math.min(h,w/9),0,0,54,6);
    const px = ctx.getImageData(0,0,54,6).data;
    const light = (a,b) => {
      let sum=0;
      for (let i=a;i<b;i++) for (let y=1;y<5;y++) {
        const j=(y*54+i)*4;
        sum+=.213*px[j]+.715*px[j+1]+.072*px[j+2];
      }
      return sum/(4*(b-a));
    };
    const left=light(7,17), rightEdge=light(37,47);
    const middle=light(24,30);
    const wishes=middle>155 && Math.max(left,rightEdge)>153 && Math.abs(left-rightEdge)>45;
    return {wishes, ink:middle>148 ? "#121619" : "#fff",
      companyX:Math.abs(left-rightEdge)>45 ? left>rightEdge ? 328 : 752 : fallback.companyX};
  } catch { return fallback; }
}

// Trim transparent margins at low resolution once per decoded cutout.
// Keep the head and shoulders in frame, anchored to the income bar or footer.
const bounds = new WeakMap();
function visiblePixels(image) {
  if (bounds.has(image)) return bounds.get(image);
  const w=image.naturalWidth || image.width, h=image.naturalHeight || image.height;
  let crop={x:0,y:0,width:w,height:h};
  try {
    const c=document.createElement("canvas");
    c.width=c.height=128;
    const ctx=c.getContext("2d");
    ctx.drawImage(image,0,0,128,128);
    const p=ctx.getImageData(0,0,128,128).data;
    let l=128,r=0,t=128,b=0;
    for (let y=0;y<128;y++) for (let x=0;x<128;x++) {
      if (p[4*(128*y+x)+3]<18) continue;
      l=Math.min(l,x); r=Math.max(r,x); t=Math.min(t,y); b=Math.max(b,y);
    }
    if (l<r && t<b) {
      l=Math.max(0,l-1); r=Math.min(128,r+2); t=Math.max(0,t-1); b=Math.min(128,b+2);
      crop={x:w*l/128,y:h*t/128,width:w*(r-l)/128,height:h*(b-t)/128};
    }
  } catch { /* An opaque or restricted canvas can still use its original dimensions. */ }
  bounds.set(image,crop);
  return crop;
}

export function Portrait({image, box, onFlip, flipped, name, nodeRef, trimSides = true}) {
  if (!image?.width) return null;
  const src=visiblePixels(image);
  // Full height for normal bust cutouts. Limit side cropping on wide photos,
  // and crop tall portraits from below so the head stays visible.
  const scale=Math.min(box.width/src.width*(trimSides ? 1.19 : 1), box.height/src.height*1.3,
    Math.max(box.width/src.width, box.height/src.height));
  const width=Math.min(box.width,src.width*scale), height=Math.min(box.height,src.height*scale);
  const crop={...src, x:src.x+(src.width-width/scale)/2,width:width/scale,height:height/scale};
  return <Image ref={nodeRef} name={name} image={image} crop={crop}
    x={box.x+(box.width-width)/2} y={box.y+box.height-height} width={width} height={height}
    scaleX={flipped ? -1:1} offsetX={flipped ? width : 0} onTap={onFlip} onClick={onFlip}/>;
}

function Art({image, box, name}) {
  if (!image?.width) return null;
  const src=visiblePixels(image);
  const scale=Math.min(box.width/src.width,box.height/src.height);
  const width=src.width*scale, height=src.height*scale;
  return <Image image={image} name={name} crop={src} x={box.x+(box.width-width)/2}
    y={box.y+(box.height-height)/2} width={width} height={height} listening={false}/>;
}

export function RankBArtwork({boxes:b,right,reel,layout,mode,strip,stripLayout,stripRight,stripBoxes,color,font="Arial",company,profileName,detail,mobile,
  promoter,promoterRef,flipPromoter,promoterFlipped,achiever,city,portrait,portraitRef,flipPortrait,
  portraitFlipped,frame,rank,trip,tripDetail,amount,digits}) {
  const custom=!reel && mode!=="original" && !!strip;
  const trophy=custom || reel || layout.wishes;
  const companyOnly=mode==="company";
  const footerRight=custom ? stripRight : right;
  const footer=custom ? stripBoxes : b;
  const autoInk=custom ? stripLayout.ink : layout.ink;
  const ink=footerInk(color, autoInk);
  // Keep the requested fill even on a very light or dark footer. Use a
  // contrasting outer stroke only when the chosen colour needs help.
  const outline=(autoInk==="#fff") !== (ink==="#fff") ? autoInk : undefined;
  return <Group name="rank-b-art" scaleX={1/REEL_RATIO} scaleY={1/REEL_RATIO}>
    <Portrait name="achiever" nodeRef={portraitRef} image={portrait} box={b.portrait}
      flipped={portraitFlipped} onFlip={flipPortrait}/>
    <Line name="recipient" value={achiever} cx={b.center} cy={b.nameY}
      width={reel ? 950 : 492} size={reel ? 74 : 36} weight="900" family={font}/>
    <Line name="recipient-detail" value={city} cx={b.center} cy={b.secondY}
      width={reel ? 935 : 488} size={reel ? 45 : 23} family={font}/>
    <Art name="rank" image={rank} box={b.rank}/>
    {frame && <Image image={frame} name="income-frame" {...b.frame} listening={false} />}
    {trip && <>
      <Art name="trip-detail" image={tripDetail} box={b.tripText}/>
      <Art name="trip-badge" image={trip} box={b.trip}/>
    </>}
    {amount && <Group name="rank-b-income">
      <GoldenAmountImages stageWidth={1080} amountText={amount} digitImageMap={digits}
        {...fitIncome(amount,b.amount,AMOUNT_GLYPHS)}/>
    </Group>}
    <Group name="rank-b-footer">
      {custom && <Image name="profile-strip" image={strip} x={0} y={b.h-120} width={1080} height={120} listening={false}/>}
      {companyOnly ? <>
        {(reel || strip) && <Line name="company-only" value={company}
          cx={footer.companyX} cy={b.h-60}
          width={552} size={43} family={font} weight="800" ink={ink} outline={outline}/>}
      </> : <>
        <Portrait name="promoter-photo" nodeRef={promoterRef} image={promoter} box={footer.promoter}
          flipped={footerRight !== promoterFlipped} onFlip={flipPromoter}/>
        <Line name="promoter-name" value={profileName} cx={footer.profileX} cy={b.h-(trophy ? mobile ? 95 : 77 : 80)}
          width={trophy ? 314 : 433} size={trophy ? 25 : 31} family={trophy ? "Georgia" : font} weight={trophy ? "bold" : "900"} ink={ink} outline={outline}/>
        <Line name="promoter-detail" value={detail} cx={footer.profileX} cy={b.h-(trophy ? mobile ? 64 : 43 : 48)}
          width={trophy ? 310 : 430} size={trophy ? 18 : 21} ink={ink} outline={outline}/>
        {mobile && (trophy ? <>
          <Rect x={footer.profileX-133} y={b.h-45} width={266} height={1} opacity={.6} fill={ink}/>
          <Line name="phone" value={mobile} cx={footer.profileX} cy={b.h-25} width={300} size={24} ink={ink} outline={outline}/>
        </> : <>
          <Line name="phone-label" value="CALL FOR ASSOCIATION" cx={footer.phoneX} cy={b.h-77} width={191} size={12} ink={ink} outline={outline}/>
          <Line name="phone" value={mobile} cx={footer.phoneX} cy={b.h-58} width={198} size={20} ink={ink} outline={outline}/>
        </>)}
      </>}
    </Group>
  </Group>;
}
