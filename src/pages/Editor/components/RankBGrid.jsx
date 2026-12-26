import React, {useLayoutEffect, useMemo, useRef, useState} from "react";
import {galleryRows} from "../rankB";
import "./rankStudio.css";

export function FormatFilter({value, onChange, items}) {
  return <div role="group" aria-label="Design size" className="rb-sizes">
    {[["all","All"],["square","Square"],["reel","Reel"]].map(([key,title])=>
      <button key={key} type="button" aria-pressed={value===key}
        disabled={key!=="all" && !items.some(g=>g.rankBFormat===key)}
        onClick={()=>onChange(key)}>
        <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.65">
          {key==="all" ? [[2,2],[11,2],[2,11],[11,11]].map(([x,y])=><rect key={x+y*20} x={x} y={y} width="6.5" height="6.5" rx="1.7"/>) :
            key==="square" ? <rect x="2.5" y="2.5" width="15" height="15" rx="3"/> :
            <rect x="4.9" y="1" width="10.2" height="18" rx="2.4"/>}
        </svg>{title}
      </button>)}
  </div>;
}

// Window the variable-height rows. The scroll canvas is only the height
// of the measured rows, so a portrait at the end can be scrolled fully into view.
export default function RankBGrid({items, large=false, renderTile}) {
  const ref=useRef(null);
  const [view,setView]=useState({width:320,top:0,height:450});
  useLayoutEffect(()=>{
    const node=ref.current;
    let frame;
    function read() {
      frame=0;
      const width=node.clientWidth;
      const height=node.clientHeight;
      const top=node.scrollTop;
      if (width) setView(v=>v.width===width && v.height===height && v.top===top?v:{width,height,top});
    }
    function schedule(){ if(!frame) frame=requestAnimationFrame(read); }
    const observer=typeof ResizeObserver==="function" ? new ResizeObserver(schedule) : null;
    observer?.observe(node);
    node.addEventListener("scroll",schedule,{passive:true});
    window.addEventListener("resize",schedule);
    read();
    return ()=>{
      node.removeEventListener("scroll",schedule);
      window.removeEventListener("resize",schedule);
      observer?.disconnect();
      if(frame) cancelAnimationFrame(frame);
    };
  },[]);
  const {rows,height,gap}=useMemo(()=>galleryRows(items,view.width,large,view.height),[items,view.width,large,view.height]);
  const visible=rows.filter(r=>r.y+r.height>=view.top-240 && r.y<view.top+view.height+240);
  return <div className="rb-grid" data-template-scroll="true" ref={ref}>
    <div style={{position:"relative",height:height+20}}>
      {visible.map(({start,y,height,widths})=><div key={start} style={{position:"absolute",top:y,
        height,display:"grid",gridTemplateColumns:widths.map(w=>w+"px").join(" "),gap}}>
        {widths.map((_,i)=>renderTile(items[start+i],start+i))}
      </div>)}
    </div>
  </div>;
}
