import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {renderMembershipHandoff, membershipHandoffErrorKind} from '../src/services/membershipHandoffView.mjs';
class Element {
  constructor(tag, ownerDocument) { this.tagName=tag; this.ownerDocument=ownerDocument; this.children=[]; this.attributes={}; this.textContent=''; }
  append(...nodes) { this.children.push(...nodes); }
  replaceChildren(...nodes) { this.children=nodes; }
  setAttribute(key,val) { this.attributes[key]=val; }
}
function root(){ const doc={createElement:tag=>new Element(tag,doc)}; return doc.createElement('div'); }
function all(node) { return [node,...node.children.flatMap(all)]; }
function texts(node) { return all(node).map(n=>n.textContent).join(' '); }
test('loading shows actual logo and accessible progress without any confirmation button',()=>{
 const r=root();renderMembershipHandoff(r);const nodes=all(r);
 assert.equal(nodes.find(n=>n.tagName==='img').src,'/mlmboo2l.png');
 assert(nodes.some(n=>n.attributes.role==='status'));assert(nodes.some(n=>n.attributes['aria-busy']==='true'));
 assert.match(texts(r),/Signing you in/);assert(!nodes.some(n=>n.tagName==='a'||n.tagName==='button'));
});
test('account conflict has its own safe sign-out instructions; no auto logout',()=>{
 const r=root();renderMembershipHandoff(r,'conflict');const nodes=all(r);
 assert.match(texts(r),/Another account is signed in/);assert.match(texts(r),/sign out of the browser account/);
 assert(nodes.some(n=>n.attributes.role==='alert'));assert.equal(nodes.find(n=>n.tagName==='a').href,'/');
});
test('expired token requests a fresh link and clears old progress UI',()=>{
 const r=root();renderMembershipHandoff(r);renderMembershipHandoff(r,'expired');
 assert.equal(r.children.length,1);assert.match(texts(r),/fresh link/);assert.doesNotMatch(texts(r),/Signing you in/);
});
test('known errors classify accurately, unexpected server messages are not rendered',()=>{
 assert.equal(membershipHandoffErrorKind({code:'functions/failed-precondition',message:'A different account is signed in on this browser.'}),'conflict');
 assert.equal(membershipHandoffErrorKind(new Error('Browser account changed. Open a new link.')),'conflict');
 assert.equal(membershipHandoffErrorKind({code:'functions/permission-denied'}),'expired');
 assert.equal(membershipHandoffErrorKind({code:'functions/unavailable',message:'secret internal error'}),'unavailable');
 const r=root();renderMembershipHandoff(r,'unavailable');assert.doesNotMatch(texts(r),/secret internal error/);
});
test('only successful handoff skips the normal initial splash',()=>{
 const s=readFileSync(new URL('../src/main.tsx',import.meta.url),'utf8');const app=readFileSync(new URL('../src/App.jsx',import.meta.url),'utf8');
 assert.match(s,/let completedHandoff = false/);assert.match(s,/finishHandoffNavigation\(\);\s*completedHandoff = true/);
 assert.match(s,/mountApplication\(completedHandoff\)/);assert.match(app,/skipInitialSplash = false/);assert.match(app,/useState\(skipInitialSplash\)/);
});
