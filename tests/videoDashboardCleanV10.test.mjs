import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const ts=require('typescript');
const source=readFileSync(new URL('../src/pages/Video/VideoService.jsx',import.meta.url),'utf8');
const css=readFileSync(new URL('../src/pages/Video/Video.css',import.meta.url),'utf8');
// Execute the actual dashboard JSX with isolated synchronous hook/element stubs.
// No Firebase/network or DOM required; this tests the conditional layout tree.
const compiled=ts.transpileModule(source.replace(/^import .*?;\s*$/gm,'').replace('export default function VideoService','function VideoService'),{compilerOptions:{jsx:ts.JsxEmit.React, target:ts.ScriptTarget.ES2022},reportDiagnostics:true});
assert.equal(compiled.diagnostics.length,0);
const symbols=['ArrowLeft','Film','Play','MessageCircle','Plus','ChevronRight','RefreshCw','Check','Clock','Download','RotateCw','Clapperboard','Coins','SlidersHorizontal','CloudUpload','Sparkles','CircleHelp','Crown','Scissors','CheckCircle2','Layers','Link','NewRequest'];
const render=(eligible,available)=>{
 let i=0;
 const React={createElement:(type,props,...children)=>typeof type==='function'?type({...props,children}):({type,props:props||{},children}),Fragment:'fragment'};
 const useState=value=>[i++===0?{balance:{eligible,available},statuses:[],name:'Customer'}:value,()=>{}];
 const useRef=value=>({current:value});const useEffect=()=>{};
 return new Function('React','useState','useRef','useEffect',...symbols,compiled.outputText+'\nreturn VideoService();')(React,useState,useRef,useEffect,...symbols);
};
function nodes(tree){return Array.isArray(tree)?tree.flatMap(nodes):tree&&typeof tree==='object'?[tree,...nodes(tree.children)]:[];}
const withClass=(tree,name)=>nodes(tree).filter(n=>n.props?.className?.split(' ').includes(name));
const text=tree=>Array.isArray(tree)?tree.map(text).join(' '):typeof tree==='string'||typeof tree==='number'?String(tree):tree&&typeof tree==='object'?text(tree.children):'';
const links=tree=>nodes(tree).filter(n=>n.type==='Link'&&n.props.to==='/subscription');
test('inactive customer gets one filled Activate Video Service link with crown, no duplicate panel',()=>{
 const tree=render(false,0);assert.equal(links(tree).length,1);assert.match(text(links(tree)[0]),/Activate Video Service/);assert.equal(nodes(links(tree)[0]).filter(n=>n.type==='Crown').length,1);assert.equal(withClass(tree,'ve-credit-cta').length,1);assert.equal(withClass(tree,'ve-locked').length,0);assert.equal(withClass(tree,'ve-new-request').length,0);assert.equal(withClass(tree,'ve-hero').length,1);assert.equal(withClass(tree,'ve-benefits').length,1);
});
test('active credits show first; three benefits follow How It Works, without promo hero',()=>{
 const tree=render(true,3);const body=withClass(tree,'ve-home-active')[0];assert.ok(body);const all=nodes(body);assert.equal(withClass(tree,'ve-hero').length,0);assert.equal(withClass(tree,'ve-new-request').length,1);assert.equal(withClass(tree,'ve-benefits').length,1);assert.equal(withClass(tree,'ve-benefits')[0].children[0].length,3);assert.ok(all.indexOf(withClass(tree,'ve-credit')[0])<all.indexOf(withClass(tree,'ve-list-heading')[0]));assert.ok(all.indexOf(withClass(tree,'ve-how')[0])<all.indexOf(withClass(tree,'ve-benefits')[0]));assert.match(text(links(tree)[0]),/Manage Plan/);
});
test('active plan with zero credits has one Buy Credits link and no request creation',()=>{
 const tree=render(true,0);assert.equal(links(tree).length,1);assert.match(text(links(tree)[0]),/Buy Credits/);assert.equal(withClass(tree,'ve-credit-cta').length,1);assert.equal(withClass(tree,'ve-new-request').length,0);assert.equal(withClass(tree,'ve-hero').length,0);assert.equal(withClass(tree,'ve-benefits').length,1);
});
test('expired/ineligible plan does not permit request creation even with a positive reported balance',()=>{
 const tree=render(false,2);assert.equal(withClass(tree,'ve-new-request').length,0);assert.match(text(links(tree)[0]),/Activate Video Service/);
});
test('theme-filled button and active layout spacing, existing backend and pagination remain',()=>{
 assert.match(css,/\.ve \.ve-credit \.ve-credit-cta\{[^}]*background:linear-gradient\(110deg,var\(--ve-blue\),var\(--ve-deep\)\)/);
 assert.match(css,/\.ve \.ve-home-body\.ve-home-active\{margin-top:0/);
 assert.match(source,/size: 5/);assert.match(source,/api\("finalLink"/);assert.match(source,/api\("dashboard"\)/);assert.equal((source.match(/api\("dashboard"\)/g)||[]).length,1);
});
