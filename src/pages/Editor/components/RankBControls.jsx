import GestureHand from "./GestureHand";
import React from "react";

// All prompts live above the stage so no guide, hand or placeholder button is exported.
export function RankBHints({boxes:b,details,photo,amount,addProfile}) {
  const a=details.data.form?.achiever || {};
  const at=(x,y)=>({left:(100*x/1080)+"%",top:(100*y/b.h)+"%"});
  const center=box=>at(box.x+box.width/2,box.y+box.height/2);
  const missingName=!a.name?.trim() || !a.city?.trim();
  const open=()=>details.open();
  return <>
    {!photo && <button type="button" className="poster-anchor" style={center(b.portrait)}
      onClick={open} aria-label="Add Your Photo"><GestureHand/>
      <span className="poster-callout">Add Your Photo</span></button>}
    <button type="button" aria-label="Edit name and details" onClick={open}
      style={{...at(b.center,(b.nameY+b.secondY)/2),width:b.h>1080?"76%":"48%",height:"11%"}}
      className="poster-anchor">
      {missingName && <span style={{position:"absolute",top:"82%"}}><GestureHand/></span>}
    </button>
    {!amount && <button type="button" className="poster-amount" onClick={open}
      aria-label="Add Your Amount" style={center(b.amount)}>Add Your Amount</button>}
    {addProfile && <button type="button" className="poster-amount"
      onClick={()=>details.open(false,"profile")} style={at(b.profileX,b.h-60)}>Add Your Profile</button>}
  </>;
}
