import test from "node:test";
import assert from "node:assert/strict";
import { matchPushDesign, pushTarget } from "../src/utils/pushTarget.js";
import { buildEditorTemplateSeed } from "../src/utils/editorTemplateSelection.js";
const t = { id:"T", SelectType:"Good_Morning", Active:true, Launched:true, MainType:"General",
  GraphicsLink: [{id:1, url:"one"}, {id:2,url:"two",qualityId:"Q"},{id:3,url:"three",active:"false"}] };
const target = pushTarget("?pushTemplate=T&pushGraphic=Q");
test("tap selects the exact graphic even when it is second in the editor",async () => {
  const selection=await matchPushDesign(t,target,"c");
  const seed=buildEditorTemplateSeed(selection);
  assert.equal(seed.items[0].id,2);
  assert.equal(seed.items.length,2);
  assert.equal(seed.type,"Good_Morning");
  assert.equal(seed.companyId,"c");
});
test("invalid paths, general pushes and external destinations never seed a design", () => {
  for(const bad of ["", "?pushTemplate=../T&pushGraphic=Q","?pushTemplate=T","?url=https://elsewhere.example"]) assert.equal(pushTarget(bad),null);
});
test("company isolation and disabled template or graphic", async () => {
  for(const v of [{MainType:"MLM",Company:"C"},{Active:false},{Launched:false},{id:"other"}])
    assert.equal(await matchPushDesign({...t,...v},target,"c"),null);
  assert.equal(await matchPushDesign(t,{...target,graphic:"3"},"c"),null);
  assert.equal((await matchPushDesign({...t,MainType:"MLM",Company:"c"},target,"c")).selectedGraphic.id,2);
});
test("CDN type hints cannot switch the source or the template type",async()=>{
  const query="?pushTemplate=T&pushGraphic=Q&pushType=Good_Morning&pushMain=General";
  assert.equal((await matchPushDesign(t,pushTarget(query),"c")).selectedGraphic.id,2);
  assert.equal(await matchPushDesign(t,pushTarget(query.replace("Good_Morning","Festival")),"c"),null);
});
