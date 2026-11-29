import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {activateVideoMembership,isAppWebView} from '../src/services/membershipMode.mjs';
import {markVideoReturn} from '../src/services/membershipReturn.mjs';
const require=createRequire(import.meta.url);
const ts=require('typescript');
const source=readFileSync(new URL('../src/pages/Video/VideoService.jsx',import.meta.url),'utf8');
const css=readFileSync(new URL('../src/pages/Video/Video.css',import.meta.url),'utf8');
// Execute the actual dashboard JSX with isolated synchronous hook/element stubs.
// No Firebase/network or DOM required; this tests the conditional layout tree.
const compiled=ts.transpileModule(source.replace(/^import .*?;\s*$/gm,'').replace('export default function VideoService','function VideoService'),{compilerOptions:{jsx:ts.JsxEmit.React, target:ts.ScriptTarget.ES2022},reportDiagnostics:true});
assert.equal(compiled.diagnostics.length,0);
const symbols=['ArrowLeft','Film','Play','MessageCircle','Plus','ChevronRight','RefreshCw','Check','Clock','Download','RotateCw','Clapperboard','Coins','SlidersHorizontal','CloudUpload','Sparkles','CircleHelp','Crown','Scissors','CheckCircle2','Layers','Link','NewRequest','MembershipPrompt'];
const render=(eligible,available,app=false,env=app?{ReactNativeWebView:{}}:{},events=[])=>{
 let i=0;
 const React={createElement:(type,props,...children)=>typeof type==='function'?type({...props,children}):({type,props:props||{},children}),Fragment:'fragment'};
 const useState=value=>{ const index=i++; return [index===0?{balance:{eligible,available},statuses:[],name:'Customer'}:value,next=>events.push([index,next])]; };
 const useRef=value=>({current:value});const useEffect=()=>{};
 return new Function('React','useState','useRef','useEffect','isAppWebView','activateVideoMembership','useNavigate','markVideoReturn','auth','window',...symbols,compiled.outputText+'\nreturn VideoService();')(React,useState,useRef,useEffect,()=>isAppWebView(env),args=>activateVideoMembership(args,env),()=>path=>events.push(["navigate",path]),markVideoReturn,{currentUser:{uid:"u"}},{localStorage:{setItem(){}}},...symbols);
};
function nodes(tree){return Array.isArray(tree)?tree.flatMap(nodes):tree&&typeof tree==='object'?[tree,...nodes(tree.children)]:[];}
const withClass=(tree,name)=>nodes(tree).filter(n=>n.props?.className?.split(' ').includes(name));
const text=tree=>Array.isArray(tree)?tree.map(text).join(' '):typeof tree==='string'||typeof tree==='number'?String(tree):tree&&typeof tree==='object'?text(tree.children):'';
const links=tree=>nodes(tree).filter(n=>n.type==='Link'&&n.props.to==='/subscription');
test('inactive customer gets one filled Activate Video Service button with crown, no duplicate panel',()=>{
 const tree=render(false,0);assert.equal(links(tree).length,0);assert.match(text(withClass(tree,'ve-credit-cta')[0]),/Activate Video Service/);assert.equal(nodes(withClass(tree,'ve-credit-cta')[0]).filter(n=>n.type==='Crown').length,1);assert.equal(withClass(tree,'ve-credit-cta').length,1);assert.equal(withClass(tree,'ve-locked').length,0);assert.equal(withClass(tree,'ve-new-request').length,0);assert.equal(withClass(tree,'ve-hero').length,1);assert.equal(withClass(tree,'ve-benefits').length,1);
});
test('active credits show first; three benefits follow How It Works, without promo hero',()=>{
 const tree=render(true,3);const body=withClass(tree,'ve-home-active')[0];assert.ok(body);const all=nodes(body);assert.equal(withClass(tree,'ve-hero').length,0);assert.equal(withClass(tree,'ve-new-request').length,1);assert.equal(withClass(tree,'ve-benefits').length,1);assert.equal(withClass(tree,'ve-benefits')[0].children[0].length,3);assert.ok(all.indexOf(withClass(tree,'ve-credit')[0])<all.indexOf(withClass(tree,'ve-list-heading')[0]));assert.ok(all.indexOf(withClass(tree,'ve-how')[0])<all.indexOf(withClass(tree,'ve-benefits')[0]));assert.match(text(links(tree)[0]),/Manage Plan/);
});
test('active plan with zero credits has one Buy Credits button and no request creation',()=>{
 const tree=render(true,0);assert.equal(links(tree).length,0);assert.match(text(withClass(tree,'ve-credit-cta')[0]),/Buy Credits/);assert.equal(withClass(tree,'ve-credit-cta').length,1);assert.equal(withClass(tree,'ve-new-request').length,0);assert.equal(withClass(tree,'ve-hero').length,0);assert.equal(withClass(tree,'ve-benefits').length,1);
});
test('expired/ineligible plan does not permit request creation even with a positive reported balance',()=>{
 const tree=render(false,2);assert.equal(withClass(tree,'ve-new-request').length,0);assert.match(text(withClass(tree,'ve-credit-cta')[0]),/Activate Video Service/);
});
test('theme-filled button and active layout spacing, existing backend and pagination remain',()=>{
 assert.match(css,/\.ve \.ve-credit \.ve-credit-cta\{[^}]*background:linear-gradient\(110deg,var\(--ve-blue\),var\(--ve-deep\)\)/);
 assert.match(css,/\.ve \.ve-home-body\.ve-home-active\{margin-top:0/);
 assert.match(source,/size: 5/);assert.match(source,/api\("finalLink"/);assert.match(source,/api\("dashboard"\)/);assert.equal((source.match(/api\("dashboard"\)/g)||[]).length,1);
});

test('Android WebView activation has one info button and no direct plan link',()=>{ const tree=render(false,0,true);assert.equal(links(tree).length,0);const buttons=withClass(tree,'ve-credit-cta');assert.equal(buttons.length,1);assert.equal(buttons[0].type,'button');assert.match(text(buttons[0]),/Activate Video Service/);assert.equal(withClass(tree,'ve-new-request').length,0); });
test('existing paid app customers retain manage plan and new video request',()=>{const tree=render(true,2,true);assert.equal(links(tree).length,1);assert.match(text(links(tree)[0]),/Manage Plan/);assert.equal(withClass(tree,'ve-new-request').length,1);});

test('actual CTA click routes browser only, and late Android bridge opens modal without navigation',()=>{
 const browser={},webEvents=[];const web=render(false,0,false,browser,webEvents);withClass(web,'ve-credit-cta')[0].props.onClick();assert.deepEqual(webEvents,[["navigate","/subscription"]]);
 const late={},appEvents=[];const app=render(false,0,false,late,appEvents);late.ReactNativeWebView={postMessage(){}};withClass(app,'ve-credit-cta')[0].props.onClick();assert.equal(appEvents.length,1);assert.equal(typeof appEvents[0][0],'number');assert.equal(appEvents[0][1],true);
});
test('out-of-credit native customer clicks membership information rather than navigating',()=>{const events=[];const tree=render(true,0,true,{MLMLIVE_CONSUMPTION_ONLY:true},events);assert.match(text(withClass(tree,'ve-credit-cta')[0]),/Membership Info/);withClass(tree,'ve-credit-cta')[0].props.onClick();assert.equal(events.length,1);assert.equal(events[0][1],true);assert.notEqual(events[0][0],'navigate');});
