import React, {useEffect, useLayoutEffect, useRef, useState} from "react";
import {Group, Image, Layer, Stage} from "react-konva";
import {Check, ChevronLeft, ChevronRight, Copy, Download, X, ChevronDown, ChevronUp} from "lucide-react";
import {SLIDE_MS, swipeStep} from "../rankB";
import "./rankStudio.css";

const names={profile:"Profile",original:"Original",company:"Company"};
const descriptions={profile:"Profile + details",original:"Original footer",company:"Company name only"};

// Animate the previous poster as a temporary bitmap. One live Konva editor and
// one video element stay mounted. No new images, videos or data reads per slide.
export function useRankBSlides({stageRef, deckKey, modes, index, onChange, enabled, locked, suppressTap, exporting}) {
  const gesture=useRef(null);
  const movement=useRef(null);
  const live=useRef(null);
  const bitmap=useRef(null);
  const timer=useRef(null);
  const [paused,setPaused]=useState(false);
  const [pressed,setPressed]=useState(false);
  const [reset,refresh]=useState(0);
  const [reduced,setReduced]=useState(()=>typeof matchMedia!=="undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [hidden,setHidden]=useState(()=>typeof document!=="undefined" && document.hidden);
  const active=enabled && modes.length>1;
  const stop=()=>clearTimeout(timer.current);
  const canMove=active && !locked;
  const cancelMotion=()=>{
    for (const item of movement.current?.players || []) item.cancel();
    movement.current=null;
    if(bitmap.current) bitmap.current.hidden=true;
  };
  useLayoutEffect(()=>{
    gesture.current=null;
    setPressed(false);
    setPaused(false);
    cancelMotion();
    return ()=>{stop();cancelMotion();};
  },[deckKey,active]);
  useEffect(()=>{
    if (!active) return;
    const query=window.matchMedia?.("(prefers-reduced-motion: reduce)");
    const check=()=>{setHidden(document.hidden);setReduced(!!query?.matches);};
    check();
    document.addEventListener("visibilitychange",check);
    query?.addEventListener?.("change",check);
    return ()=>{
      document.removeEventListener("visibilitychange",check);
      query?.removeEventListener?.("change",check);
    };
  },[active]);

  function go(next,dir,manual=true){
    if (!canMove || exporting.current) return;
    stop();
    refresh(n=>n+1);
    if(index===next)return;
    cancelMotion();
    const c=bitmap.current;
    const source=stageRef.current?.container()?.querySelector("canvas");
    if(c && source && live.current?.animate && !reduced && source.width && source.height){
      c.width=Math.min(source.width,640);
      c.height=Math.round(c.width*source.height/source.width);
      const ctx=c.getContext("2d");
      if (ctx) {
        ctx.drawImage(source,0,0,c.width,c.height);
        movement.current={dir,next};
      }
    }
    onChange(next,manual);
  }
  const latest=useRef(null);
  useLayoutEffect(()=>{latest.current=go;});
  useLayoutEffect(()=>{
    const m=movement.current, c=bitmap.current;
    if(locked){cancelMotion();return;}
    if(!m || m.next!==index || !live.current || !c || m.players)return;
    stageRef.current?.draw();
    c.hidden=false;
    const timing={duration:315,easing:"cubic-bezier(.21,.72,.2,1)"};
    const translate=n=>({transform:"translate3d("+n+"%,0,0)"});
    m.players=[c.animate([translate(0),translate(-100*m.dir)],timing),
      live.current.animate([translate(100*m.dir),translate(0)],timing)];
    m.players[0].onfinish=()=>{
      if(movement.current===m){c.hidden=true;movement.current=null;}
    };
  },[locked,index,stageRef]);
  useEffect(()=>{
    if(!canMove || hidden || paused || pressed || reduced)return;
    timer.current=setTimeout(()=>{
      if(!gesture.current && !document.hidden)latest.current((index+1)%modes.length,1,false);
    },SLIDE_MS);
    return stop;
  },[deckKey,index,modes.length,canMove,hidden,pressed,paused,reduced,reset]);

  const handlers=!canMove?{}:{
    onPointerDownCapture(e){
      if(!e.isPrimary || e.button!==0)return;
      stop();
      setPressed(true);
      gesture.current={x:e.clientX,y:e.clientY,id:e.pointerId};
    },
    onPointerMoveCapture(e){
      const p=gesture.current;
      if(!p || p.id!==e.pointerId)return;
      if(!p.dragged && Math.abs(e.clientX-p.x)>10 && Math.abs(e.clientX-p.x)>Math.abs(e.clientY-p.y)){
        p.dragged=true;
        suppressTap.current=performance.now()+450;
        try {
          if(!e.currentTarget.hasPointerCapture?.(p.id))e.currentTarget.setPointerCapture?.(p.id);
        } catch { /* The OS can cancel a touch before capture. */ }
      }
    },
    onPointerCancelCapture(){gesture.current=null;setPressed(false);refresh(n=>n+1);},
    onLostPointerCapture(e){if(gesture.current?.id===e.pointerId && e.currentTarget===e.target){gesture.current=null;setPressed(false);}},
    onPointerUpCapture(e){
      const p=gesture.current;
      if(!p || p.id!==e.pointerId)return;
      gesture.current=null;
      setPressed(false);
      const dir=swipeStep(e.clientX-p.x,e.clientY-p.y,e.currentTarget.getBoundingClientRect().width);
      if(dir || p.dragged)suppressTap.current=performance.now()+360;
      if(dir)go((index+dir+modes.length)%modes.length,dir);
    },
    onPointerLeave(e){
      if(e.pointerType==="mouse" && !e.currentTarget.hasPointerCapture?.(e.pointerId)){
        gesture.current=null;setPressed(false);
      }
    },
    onClickCapture(e){
      if(performance.now()<suppressTap.current){e.preventDefault();e.stopPropagation();}
    },
  };
  useEffect(()=>{if(locked){gesture.current=null;setPressed(false);}},[locked]);
  return {live,bitmap,handlers,stop,
    controls:active && <div className="rb-dots" role="group" aria-label="Footer designs">
      {modes.map((mode,i)=><button type="button" key={mode} disabled={locked}
        aria-label={names[mode]+" footer"} aria-pressed={index===i}
        onClick={()=>go(i,i>index?1:-1)}><span/></button>)}
      {!reduced && <button type="button" disabled={locked} className="rb-toggle"
        aria-label={paused?"Play designs":"Pause designs"} onClick={()=>setPaused(v=>!v)}>
        <svg width="13" height="13" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
          <path d={paused?"M4 2L14 8 4 14Z":"M3 2H6V14H3ZM10 2H13V14H10Z"}/>
        </svg>
      </button>}
    </div>};
}

function Captions({categories, activeCat, currentPosts, handleCatChange, buildFullText,
  expandedId, setExpandedId, copiedId, handleCopy}) {
  const shayari = categories.find(c => c.id === "shayari");
  const ordered = shayari ? [shayari, ...categories.filter(c => c !== shayari)] : categories;
  return <section className="rb-captions" aria-label="Shayari and captions">
    <div className="rb-categories" data-guide="caption-categories" role="group" aria-label="Caption category">
      {ordered.map(cat => <button key={cat.id} type="button" aria-pressed={activeCat === cat.id}
        onClick={e => {
          handleCatChange(cat.id);
          e.currentTarget.scrollIntoView({block:"nearest", inline:"nearest"});
        }}>{cat.title}</button>)}
    </div>
    <div className="rb-posts" data-guide="caption-list">
      {currentPosts.map(post => {
        const id = post.id + activeCat;
        const copied = copiedId === id;
        const expanded = expandedId === id;
        return <article className="rb-post" key={id}>
          <div className="rb-post-heading">
            <strong lang="hi">{post.title}</strong>
            <button type="button" data-guide="caption-copy" onClick={() => handleCopy(post)}>
              {copied ? <Check size={15}/> : <Copy size={15}/>}
              {copied ? "Copied!" : "Copy"}
            </button>
          </div>
          <p lang="hi" className={expanded ? "" : "rb-excerpt"}>
            {expanded ? buildFullText(post) : post.caption}
          </p>
          <button className="rb-expand" type="button" aria-expanded={expanded}
            onClick={() => setExpandedId(expanded ? null : id)}>
            {expanded ? <>Show less <ChevronUp size={15}/></> : <>Full caption <ChevronDown size={15}/></>}
          </button>
        </article>;
      })}
    </div>
  </section>;
}

export function RankBDownload({art, header, background, modes, index, select, reel, height,
  onClose, onConfirm, blocked, captions}) {
  const dialog = useRef(null);
  const drag = useRef(null);
  const submitted = useRef(false);
  const multiple = modes.length > 1;
  const mode = modes[index];
  const step = delta => select((index + delta + modes.length) % modes.length);

  useLayoutEffect(() => {
    const el = dialog.current;
    const lastFocus = document.activeElement;
    if (el.showModal) el.showModal();
    else el.setAttribute("open", "");
    el.querySelector(".rb-close")?.focus({preventScroll:true});
    return () => {
      if (el.open) el.close?.();
      lastFocus?.focus?.({preventScroll:true});
    };
  }, []);

  const swipe = !multiple ? {} : {
    onPointerDown(e) {
      if (!e.isPrimary || e.button !== 0) return;
      drag.current = {id:e.pointerId, x:e.clientX, y:e.clientY};
      e.currentTarget.setPointerCapture?.(e.pointerId);
    },
    onPointerCancel() { drag.current = null; },
    onLostPointerCapture() { drag.current = null; },
    onPointerUp(e) {
      const p = drag.current;
      if (!p || p.id !== e.pointerId) return;
      drag.current = null;
      const delta = swipeStep(e.clientX - p.x, e.clientY - p.y, e.currentTarget.clientWidth);
      if (delta) step(delta);
    },
  };
  // A single, non-interactive preview. Reuse the editor's decoded photo,
  // video frame and Konva artwork without creating another video player.
  const w = reel ? 280 : 400;
  const h = Math.round(height * w / 320);
  return <dialog ref={dialog} className="rb-sheet" aria-modal="true" aria-label="Choose your design"
    onCancel={e => {e.preventDefault(); onClose();}}
    onClick={e => { if (e.target === e.currentTarget) onClose(); }}
    onKeyDown={e => {
      if (!multiple || e.target.closest(".rb-captions")) return;
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        e.preventDefault();
        step(e.key === "ArrowLeft" ? -1 : 1);
      }
    }}>
    <div className="rb-sheet-panel">
      <div className="rb-sheet-title">
        <h2>{multiple ? "Choose your design" : "Preview design"}</h2>
        {multiple && <span className="rb-count">{index + 1} / {modes.length}</span>}
        <button type="button" className="rb-close" aria-label="Close" onClick={onClose}><X size={20}/></button>
      </div>
      <div className="rb-sheet-scroll">
        <div className={multiple ? "rb-download" : "rb-download rb-single"} role="group" aria-label="Download options">
          <div className={"rb-sample" + (reel ? " rb-tall" : "")} {...swipe}
            role="img" aria-label={descriptions[mode] + " preview"}>
            <Stage width={w} height={h} listening={false}>
              <Layer listening={false}>
                <Group scaleX={w/320} scaleY={h/height}>
                  <Image image={background} width={320} height={height}/>
                  {React.cloneElement(art, {mode, portraitRef:null, promoterRef:null,
                    flipPromoter:undefined, flipPortrait:undefined})}
                  {header}
                </Group>
              </Layer>
            </Stage>
          </div>
          {multiple && <div className="rb-nav">
            <button type="button" className="rb-arrow" aria-label="Previous design"
              onClick={() => step(-1)}><ChevronLeft size={21}/></button>
            <div className="rb-current">
              <strong aria-live="polite" aria-atomic="true">
                <span className="rb-tick"><Check size={13} strokeWidth={3.4}/></span>
                {descriptions[mode]}
              </strong>
              <div className="rb-select" role="group" aria-label="Choose footer">
                {modes.map((key,i) =>
                  <button type="button" key={key} aria-label={names[key]+" design"}
                    aria-pressed={i === index} onClick={() => select(i)}><span/></button>)}
              </div>
            </div>
            <button type="button" className="rb-arrow" aria-label="Next design"
              onClick={() => step(1)}><ChevronRight size={21}/></button>
          </div>}
        </div>
        <Captions {...captions}/>
      </div>
      <div className="rb-confirm">
        <button type="button" disabled={blocked || !mode}
          onClick={() => {
            if (submitted.current || blocked || !mode) return;
            submitted.current = true;
            onConfirm();
          }}>
          <Download size={19} strokeWidth={2.4}/> Download {multiple ? "· " + descriptions[mode] : "design"}
        </button>
      </div>
    </div>
  </dialog>;
}
