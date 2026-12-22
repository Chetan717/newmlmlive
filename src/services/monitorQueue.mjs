import { auth } from '@firebase-config';
// Nothing is persisted across logouts. Network activity is detached from downloads.
const base=String(import.meta.env.VITE_MONITOR_URL||'').replace(/\/+$/,'');
const enabled=/^https:\/\/[a-z0-9.-]+(?::\d+)?$/i.test(base);
const hex=b=>Array.from(new Uint8Array(b),n=>n.toString(16).padStart(2,'0')).join('');
const sessions=new WeakMap();
let current;
function state(owner) {
  if(!enabled || !owner || !/^mobile_\d{10}$/.test(owner.uid))return null;
  if(!sessions.has(owner))sessions.set(owner,{owner,queue:[],recent:new Map(),company:''});
  return sessions.get(owner);
}
function schedule(s){
  if(!s.timer && !s.busy && s.queue.length)s.timer=setTimeout(()=>flush(s),60000);
}
async function flush(s){
  if(!s || s.busy || !s.queue.length)return;
  clearTimeout(s.timer);
  s.timer=null;
  if(auth.currentUser!==s.owner){s.queue=[];return;}
  s.busy=true;
  const batch=s.queue.splice(0,20);
  try {
    const token=await s.owner.getIdToken();
    if(auth.currentUser!==s.owner)return;
    const ctl=new AbortController(), timeout=setTimeout(()=>ctl.abort(),8500);
    try{
      const res=await fetch(base+'/monitor/v2/events',{method:'POST',redirect:'error',keepalive:true,
        signal:ctl.signal,headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},
        body:JSON.stringify({events:batch.map(b=>b.event)})});
      if(res.status>=500 || res.status===429)throw Error();
    } finally{clearTimeout(timeout);}
  }catch{
    if(auth.currentUser===s.owner)s.queue=batch.filter(b=>!b.retried && Date.now()-b.event.at<180000)
      .map(b=>({...b,retried:true})).concat(s.queue).slice(0,80);
  } finally {s.busy=false;schedule(s);}
}
export function note(kind,category='',title='',design='',owner=auth.currentUser){
  try{
    const s=state(owner);
    if(!s || owner!==auth.currentUser)return;
    const at=Date.now(),day=Math.floor((at+19800000)/86400000);
    if(kind!=='download'){
      const key=[kind,category,title,design,day].join('|');
      const interval=['visit','signup'].includes(kind)?86400000:kind==='create'?15000:300000;
      if(at-(s.recent.get(key)||0)<interval)return;
      if(s.recent.size>=160)s.recent.delete(s.recent.keys().next().value);
      s.recent.set(key,at);
    }
    if(s.queue.length>=80)return;
    s.queue.push({event:{kind,category,title,design,company:s.company,at,id:hex(crypto.getRandomValues(new Uint8Array(16)))}});
    schedule(s);
  }catch{}
}
export async function monPoster(kind,graphic,type,subType){
  try{
    const owner=auth.currentUser;
    if(!state(owner))return;
    const t=graphic?._template||{}, serial=t.serial?' #'+t.serial:'';
    const category=String(t.SelectType||t.type||type||'Poster').slice(0,40);
    const title=String(t.title||t.name||t.Subtype||subType||category).slice(0,55)+serial;
    const id=[t.id,graphic?.id||graphic?._id||String(graphic?.url||'').split(/[?#]/)[0]||title].join('/');
    const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(id));
    note(kind,category,title.slice(0,72),hex(hash).slice(0,24),owner);
  }catch{}
}
export function observeApp(path,company,user){
  try{
    const s=state(user);
    if(current && current!==s) {clearTimeout(current.timer);current.queue=[];sessions.delete(current.owner);}
    current=s;
    if(!s || user!==auth.currentUser)return;
    s.company=String(company||'').trim().slice(0,54);
    const category=/editor|mlmform/i.test(path)?'poster':/profile/i.test(path)?'profile':/pay|membership|purchase/i.test(path)?'payment':path==='/'?'home':'other';
    const seen=()=>{note('visit',category);if(path!=='/')note('active',category);};
    seen();
    if(category==='poster')note('start','poster');
    const hide=()=>void flush(s);
    const visible=()=>document.hidden?hide():seen();
    const issue=()=>note('issue','script');
    const offline=()=>note('issue','network');
    const input=()=>note('active',category);
    window.addEventListener('error',issue);
    window.addEventListener('offline',offline);
    window.addEventListener('pointerdown',input,{passive:true});
    window.addEventListener('pagehide',hide);
    document.addEventListener('visibilitychange',visible);
    return ()=>{
      window.removeEventListener('error',issue);
      window.removeEventListener('offline',offline);
      window.removeEventListener('pointerdown',input);
      window.removeEventListener('pagehide',hide);
      document.removeEventListener('visibilitychange',visible);
    };
  }catch{}
}
