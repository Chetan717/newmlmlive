import { isAppWebView, activateVideoMembership } from "../../services/membershipMode.mjs";
import { refreshMembership } from "../../services/refreshMembership";
import { auth } from "../../Firebase";
import { markVideoReturn, hasVideoReturn, clearVideoReturn, videoMembershipResult } from "../../services/membershipReturn.mjs";
import MembershipPrompt from "../Subscription/MembershipPrompt";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowLeft, LoaderCircle, Film, Play, MessageCircle, Plus, ChevronRight, RefreshCw, Check, Clock, Download, RotateCw, Clapperboard, Coins, SlidersHorizontal, CloudUpload, Sparkles, Crown, Scissors, CheckCircle2, Layers } from "lucide-react";
import { Link, useNavigate } from "react-router";
import { api } from "./uploads";
import { openMembershipBrowser } from "../../services/membershipHandoff";
import { membershipUpdateRequired, MEMBERSHIP_UPDATE_URL, openMembershipUpdate } from "../../services/membershipVersionGate.mjs";
import NewRequest from "./NewRequest";
import { getUser, VERIFIED_USER_CHANGED_EVENT } from "../../utils/authStorage";
import { getSupportWhatsAppUrl } from "../../utils/marketingSupport.js";
import "./Video.css";
function ActivateVideoButton({ onBrowserLaunch }) {
  const navigate = useNavigate();
  const active = useRef(null);
  const generation = useRef(0);
  const manual = useRef(null);
  const [phase, setPhase] = useState("idle");
  const [message, setMessage] = useState("");
  useEffect(() => () => { generation.current++; active.current = null; manual.current = null; }, []);

  async function openPlans() {
    if (active.current) return;
    setMessage("");
    if (!isAppWebView()) { navigate("/subscription"); return; }
    if (membershipUpdateRequired()) { setPhase("update"); return; }
    const uid = auth.currentUser?.uid;
    if (!uid) { setMessage("Sign in again to open plans."); return; }
    const fallback = manual.current;
    manual.current = null;
    const version = fallback?.uid === uid ? generation.current : ++generation.current;
    const attempt = {};
    active.current = attempt;
    const current = () => generation.current === version && auth.currentUser?.uid === uid;
    setPhase("opening");
    try {
      markVideoReturn(window.localStorage, uid);
      onBrowserLaunch();
      const result = fallback?.uid === uid ? fallback.open() : await openMembershipBrowser(current);
      if (!current()) return;
      if (result?.openFromTap) {
        manual.current = { uid, open: result.openFromTap };
        // The handoff validates the original attempt when this callback is used.
        setPhase("manual");
      } else {
        setPhase("idle");
        if (!result?.acknowledged) setMessage("If plans did not open, tap again.");
      }
    } catch (error) {
      if (active.current === attempt) {
        setMessage(error?.message || "Could not open plans. Please try again.");
        setPhase("idle");
      }
    } finally {
      if (active.current === attempt) { active.current = null; setPhase(p => p === "opening" ? "idle" : p); }
    }
  }
  return <>
    {phase === "update"
      ? <a className="primary ve-credit-cta" href={MEMBERSHIP_UPDATE_URL} onClick={openMembershipUpdate}>Update app to open plans</a>
      : <button type="button" className="primary ve-credit-cta" disabled={phase === "opening"}
          aria-busy={phase === "opening"} onClick={openPlans}>
          {phase === "opening" ? <LoaderCircle className="animate-spin" size={19} aria-hidden="true"/> : <Crown size={19} aria-hidden="true"/>}
          <span role="status">{phase === "opening" ? "Opening plans…" : phase === "manual" ? "Open in browser" : "Activate Video Service"}</span>
        </button>}
    {message && <small style={{ gridColumn: "1 / -1" }} role="status">{message}</small>}
  </>;
}

function drivePreview(link) {
  let u;
  try { u = new URL(link); } catch { return undefined; }
  if (u.origin !== "https://drive.google.com" || !/^\/file\/d\/[\w-]+\/view$/.test(u.pathname)) return undefined;
  u.pathname = u.pathname.replace(/\/view$/, "/preview");
  return u.href;
}
function openNativeVideoLink(link) {
  if (!window.ReactNativeWebView || !window.MLMLIVE_NATIVE_VIDEO_LINKS) return false;
  window.ReactNativeWebView.postMessage(JSON.stringify({type: "OPEN_VIDEO_EXTERNAL", url: link}));
  return true;
}
function nativeVideoLinkClick(event, link) {
  if (openNativeVideoLink(link)) event.preventDefault();
}
const fmt = (t) => t ? new Date(t).toLocaleString() : "";
const date = (t) => t ? new Date(t).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "";
const duration = (n) => `${String(Math.floor(n / 60)).padStart(2, "0")}:${String(Math.floor(n % 60)).padStart(2, "0")}`;
const labels = {"Under Review":"For review", "Correction Requested":"Revision", Completed:"Completed", Editing:"In progress", Downloaded:"In progress"};
function Status({value}) { return <b className="ve-status" data-status={value}>{value === "Completed" ? <Check size={13}/> : value === "Correction Requested" ? <RotateCw size={12}/> : <Clock size={12}/>} {labels[value] || value}</b>; }
function Support({ info, id }) {
  const readUrl = () => getSupportWhatsAppUrl(getUser());
  const [supportUrl, setSupportUrl] = useState(readUrl);
  useEffect(() => {
    const sync = () => setSupportUrl(getSupportWhatsAppUrl(getUser()));
    sync();
    window.addEventListener(VERIFIED_USER_CHANGED_EVENT, sync);
    return () => window.removeEventListener(VERIFIED_USER_CHANGED_EVENT, sync);
  }, []);
  const text = `Hello MLMLive Video Editing Team, I am ${info.name}. I need help with my video editing ${id ? "request " + id : "service"}.`;
  const href = `${supportUrl}?text=${encodeURIComponent(text)}`;
  return (
    <a className="ve-support" target="_blank" rel="noopener noreferrer" href={href}
      onClick={event => nativeVideoLinkClick(event, event.currentTarget.href)}>
      <span className="ve-support-icon"><MessageCircle size={25}/></span>
      <span><strong>Need Help?</strong><small>Contact our support on WhatsApp</small></span>
      <ChevronRight size={20}/>
    </a>
  );
}
function Thumb({row, large=false, onPlay}) {
  const body = <>{row.thumbnail ? <img src={row.thumbnail} alt="Original clip thumbnail" loading="lazy"/> : <Film size={large?48:26}/>} {onPlay && <span className="ve-play"><Play fill="currentColor" size={large?28:14}/></span>}{row.duration>0 && <small className="ve-duration">{duration(row.duration)}</small>}</>;
  return onPlay ? <button type="button" className={`ve-thumb ${large?"ve-thumb-large":""}`} onClick={onPlay} aria-label="Play edited video">{body}</button> : <span className={`ve-thumb ${large?"ve-thumb-large":""}`}>{body}</span>;
}
function HeroArt(){return <div className="ve-hero-art" aria-hidden="true"><div className="ve-art-glow"/><Clapperboard className="ve-art-board" strokeWidth={1.6}/><Scissors className="ve-art-scissors" strokeWidth={1.8}/><Sparkles className="ve-art-spark"/></div>}
function ServiceBenefits(){return <div className="ve-benefits">{[[SlidersHorizontal,"Professional","Editing"],[Clock,"Easy","Delivery"],[Layers,"Free","Revisions"]].map(([Icon,a,b],i)=><div key={a}><span className={`ve-benefit-icon benefit-${i}`}><Icon size={21}/></span><strong>{a}<br/>{b}</strong></div>)}</div>;}
const stages = [["Request Received",["Submitted"]],["In Editing",["Downloaded","Editing"]],["For Review",["Under Review","Correction Requested"]],["Completed & Delivered",["Completed"]]];
const stageIndex = {Submitted:0,Assigned:0,Downloaded:1,Editing:1,"Under Review":2,"Correction Requested":2,Completed:3};
function Timeline({row,history}) {
  const active=stageIndex[row.status] ?? -1;
  if(active<0) return <article className="ve-panel"><h3>Request Progress</h3><p>This request is {row.status.toLowerCase()}.</p></article>;
  return <article className="ve-panel ve-progress-panel"><h3>Request Progress</h3><div className="ve-timeline">{stages.map(([label,statuses],i)=>{const reached=i<=active;const time=i===0?row.created:history.filter(h=>statuses.includes(h.status)&&h.time).map(h=>h.time).sort((a,b)=>b-a)[0];return <div key={label} className={reached?"done":""} aria-current={i===active?"step":undefined}><span className="ve-step-dot">{reached?<Check size={15}/>:i+1}</span><div><strong>{label}</strong><small>{reached&&time?fmt(time):i===active?"Current step":reached?"Done":"Pending"}</small></div></div>})}</div></article>;
}
export default function VideoService() {
  const navigate = useNavigate();
  const [info, setInfo] = useState(null),
    [rows, setRows] = useState([]),
    [cursor, page] = useState(null),
    [status, filter] = useState("");
  const [detail, setDetail] = useState(null),
    [form, newForm] = useState(false),
    [playing, setPlaying] = useState(false),
    [detailTab, setDetailTab] = useState("Details"),
    [note, setNote] = useState(""),
    [needsChange, setNeedsChange] = useState(false),
    [expanded, setExpanded] = useState(false),
    [err, error] = useState(""),
    [busy, loading] = useState(false),
    [pageError, setPageError] = useState(""),
    [loadingMore, setLoadingMore] = useState(false);
  const [membershipOpen, setMembershipOpen] = useState(false);
  const membershipInterest = useRef(false), membershipLast = useRef(-Infinity), membershipRefresh = useRef(null);
  const running = useRef(false), pull = useRef(null), loadBoundary = useRef(null);
  async function work(fn) {
    if (running.current) return;
    running.current = true;
    loading(true);
    error("");
    try {
      await fn();
    } catch (e) {
      error(e.message);
    } finally {
      running.current = false;
      loading(false);
    }
  }
  async function list(value = status, more = false) {
    const result = await api("list", {
      ...(value ? { filter: "status", value } : {}),
      size: 5,
      cursor: more ? cursor : null,
    });
    setRows((r) => (more ? [...new Map([...r, ...result.rows].map(x => [x.id, x])).values()] : result.rows));
    page(result.cursor && (!more || result.cursor !== cursor) ? result.cursor : null);
    setPageError("");
  }
  function loadMore() {
    if (!cursor || running.current || form || detail) return;
    return work(async () => {
      setLoadingMore(true);
      setPageError("");
      try { await list(status, true); }
      catch (e) { setPageError(e.message || "Could not load more requests."); }
      finally { setLoadingMore(false); }
    });
  }
  const balanceRequest = useRef(null);
  async function refreshBalance() {
    if (balanceRequest.current) return balanceRequest.current;
    const uid = auth.currentUser?.uid;
    const request = api("dashboard").then(value => { if (!uid || auth.currentUser?.uid !== uid) throw new Error("Your account changed. Please try again."); setInfo(value); return value; }).finally(() => { balanceRequest.current = null; });
    balanceRequest.current = request;
    return request;
  }
  async function refresh() {
    await Promise.all([refreshBalance(), list()]);
  }
  function activateMembership() {
    activateVideoMembership({ navigate, showPrompt: () => {
      membershipInterest.current = true;
      markVideoReturn(window.localStorage, auth.currentUser?.uid);
      setMembershipOpen(true);
    }});
  }
  async function refreshVideoMembership() {
    if (membershipRefresh.current) return membershipRefresh.current;
    const uid = auth.currentUser?.uid;
    const pending = Promise.all([refreshMembership({ fresh: true }), refreshBalance()]).then(([, next]) => {
      if (!uid || auth.currentUser?.uid !== uid) throw new Error("Your account changed. Please try again.");
      const result = videoMembershipResult(next?.balance);
      if (result.active) {
        membershipInterest.current = false;
        clearVideoReturn(window.localStorage, uid);
        setMembershipOpen(false);
      }
      return result;
    }).finally(() => { membershipRefresh.current = null; });
    membershipRefresh.current = pending;
    return pending;
  }
  useEffect(() => {
    if (!isAppWebView() || membershipOpen || form || detail) return;
    const resume = () => {
      if ((!membershipInterest.current && !hasVideoReturn(window.localStorage, auth.currentUser?.uid)) || document.visibilityState === "hidden" || Date.now() - membershipLast.current < 1000) return;
      membershipLast.current = Date.now();
      // Popup may have been closed while the purchase was being made.
      void refreshVideoMembership().catch(e => error(e?.message || "Could not refresh membership. Please try again."));
    };
    window.addEventListener("mlmlive-membership-resume", resume);
    document.addEventListener("visibilitychange", resume);
    return () => { window.removeEventListener("mlmlive-membership-resume", resume); document.removeEventListener("visibilitychange", resume); };
  }, [membershipOpen, form, detail]);
  useEffect(() => {
    work(async () => {
      await refresh();
      // A cold start can land here after a pending app-origin activation.
      if (isAppWebView() && hasVideoReturn(window.localStorage, auth.currentUser?.uid)) await refreshVideoMembership();
    });
  }, []);
  async function open(id, play = false, preserve = false) {
    if (!preserve) { setPlaying(play); setExpanded(false); setDetailTab(play ? "Videos" : "Details"); }
    setDetail(await api("details", { id }));
    setNote("");
    setNeedsChange(false);
  }
  function download(id) {
    if (running.current) return;
    const nativeLinks = !!(window.ReactNativeWebView && window.MLMLIVE_NATIVE_VIDEO_LINKS);
    const tab = nativeLinks ? null : window.open("about:blank", "_blank");
    if (tab) tab.opener = null;
    return work(async()=>{
      try {
        const {link} = await api("finalLink", { id });
        if (!drivePreview(link)) throw Error("Invalid video link.");
        if (nativeLinks && openNativeVideoLink(link)) return;
        if (tab) tab.location.replace(link);
        else await open(id, true);
      } catch(e) {tab?.close();throw e;}
    });
  }
  async function command(action, extras = {}) {
    const r = detail.row;
    const send = (name, data = {}) => api(name, { id: r.id, version: r.version, op: crypto.randomUUID(), ...data });
    // Keep the server's review-version requirement; a deliberate final action
    // acknowledges review and then applies the decision to that same version.
    if (["approve", "correct"].includes(action) && r.reviewedVersion !== r.version)
      await send("reviewed");
    await send(action, extras);
    await Promise.all([open(r.id, false, true), refresh()]);
  }
  const r = detail?.row, b = info?.balance;
  const playable = !!(r?.link && ["Completed","Under Review"].includes(r.status) && drivePreview(r.link));
  const scrollRef=useRef(null);
  useEffect(()=>{scrollRef.current?.closest(".layout-scroll-container")?.scrollTo({top:0});},[form,r?.id]);
  // Layout scrolls inside its own container, not the window in the mobile WebView.
  // Only start another batch in response to scrolling near the list boundary.
  // Re-attaching after a fetch does not itself fetch, so short lists cannot cascade.
  useEffect(() => {
    const boundary = loadBoundary.current;
    if (!boundary || !cursor || !info || form || detail || busy || err || pageError) return;
    const scroller = scrollRef.current?.closest(".layout-scroll-container");
    const target = scroller || window;
    let frame = null;
    let disposed = false;
    const onScroll = () => {
      if (frame !== null || running.current) return;
      frame = window.requestAnimationFrame(() => {
        frame = null;
        if (disposed || running.current) return;
        const rect = boundary.getBoundingClientRect();
        const viewport = scroller?.getBoundingClientRect();
        const bottom = viewport?.bottom ?? window.innerHeight;
        const top = viewport?.top ?? 0;
        if (rect.top <= bottom + 64 && rect.bottom >= top) loadMore();
      });
    };
    target.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      disposed = true;
      target.removeEventListener("scroll", onScroll);
      if (frame !== null) window.cancelAnimationFrame(frame);
    };
  }, [cursor, status, info, form, detail, busy, err, pageError]);
  const refreshCurrent=()=>work(async()=>{await refresh();if(r)await open(r.id,false,true);});
  return <main className={`ve ${r?"ve-detail-screen":form?"ve-form-screen":"ve-home-screen"}`} ref={scrollRef} onTouchStart={e=>{const scroller=scrollRef.current?.closest(".layout-scroll-container");pull.current=!form&&!busy&&(!scroller||scroller.scrollTop<=0)?e.touches[0].clientY:null;}} onTouchEnd={e=>{if(pull.current!==null&&e.changedTouches[0].clientY-pull.current>90)refreshCurrent();pull.current=null;}} onTouchCancel={()=>{pull.current=null;}}>
    <MembershipPrompt open={membershipOpen} service="video" onClose={() => setMembershipOpen(false)} onRefresh={refreshVideoMembership}/>
    {!form && <header className="ve-topbar">
      {r ? <button aria-label="Back to requests" onClick={()=>{setDetail(null);setPlaying(false);setExpanded(false);}}><ArrowLeft size={21}/></button> : <Link to="/" aria-label="Back to home" className="ve-back"><ArrowLeft size={21}/></Link>}
      <strong>{r?"Request Details":<><span className="ve-brand-icon"><Play size={17} fill="currentColor"/></span> MLM LIVE</>}</strong>
      <button disabled={busy} aria-label="Refresh requests" onClick={refreshCurrent}><RefreshCw size={19}/></button>
    </header>}
    {err && <p role="alert" className="error">{err} <button disabled={busy} onClick={refreshCurrent}>Retry</button></p>}
    {!info && !err && <div className="ve-empty" role="status">Loading video service…</div>}
    {info && (form ? <NewRequest info={info} onClose={()=>newForm(false)} onDone={id=>{newForm(false);work(async()=>{await refresh();await open(id);});}}/> : r ? <div className="ve-detail-body">
      <article className="ve-panel ve-detail-hero">
        {playing && playable ? <div className="ve-player">
          {!expanded&&<iframe title="Edited video preview" src={drivePreview(r.link)} allow="autoplay; fullscreen" allowFullScreen/>}
          <div className="ve-player-controls"><button type="button" onClick={()=>setExpanded(true)}>Full screen</button><button type="button" onClick={()=>{setPlaying(false);setExpanded(false);}}>Close preview</button></div>
          {expanded&&createPortal(<div className="ve ve-local-modal ve-expanded-player" role="dialog" aria-modal="true" aria-label="Full video preview"><button type="button" className="ve-modal-close" onClick={()=>setExpanded(false)}>Close full screen ×</button><iframe title="Full edited video preview" src={drivePreview(r.link)} allow="autoplay; fullscreen" allowFullScreen/></div>,document.body)}
        </div> : <Thumb row={r} large onPlay={playable?()=>setPlaying(true):undefined}/>}
        {r.thumbnail && !playing && <small className="ve-preview-caption">Original clip thumbnail{playable?" · Tap to play edited video":""}</small>}
        <div className="ve-detail-heading"><div><h2>#{r.id}</h2><p>{r.category}{r.other?" · "+r.other:""}</p></div><Status value={r.status}/></div>
        <nav className="ve-detail-tabs" aria-label="Request details sections">{[["Details","Overview"],["Videos","Files"],["Corrections","Revisions"],["Activity","History"]].map(([key,label])=><button type="button" aria-pressed={detailTab===key} className={detailTab===key?"primary":""} key={key} onClick={()=>setDetailTab(key)}>{label}</button>)}</nav>
      </article>
      {["Details","Videos"].includes(detailTab) && playable && <>
        <div className={`ve-ready ${r.status==="Completed"?"":"ve-review-ready"}`}><CheckCircle2 size={24}/><strong>{r.status==="Completed"?"Your edited video is ready!":"Your video is ready for review!"}</strong></div>
        <article className="ve-panel ve-final"><h3>{r.status==="Completed"?"Final Video":"Review Video"}</h3><div className="ve-final-file"><button aria-label="Play edited video" className="ve-file-play" onClick={()=>{setPlaying(true);scrollRef.current?.closest(".layout-scroll-container")?.scrollTo({top:0,behavior:"smooth"});}}><Play fill="currentColor" size={20}/></button><div><strong>{r.status==="Completed"?"Edited video":"Edited video · v"+r.version}</strong><small>Google Drive · Video preview</small></div><a className="ve-download" href={r.link} onClick={e=>nativeVideoLinkClick(e,r.link)} target="_blank" rel="noreferrer" aria-label={r.status==="Completed"?"Download in Google Drive":"Open review in Google Drive"}><Download size={22}/></a></div><small>{r.status==="Completed"?"Open the video in Drive to download your final file.":"Watch your video before approving or requesting changes."}</small></article>
      </>}
      {["Details","Videos","Corrections"].includes(detailTab) && r.status==="Under Review" && <article className="ve-panel ve-review-actions">
        <h3>Happy with your video?</h3><p>Watch the video, then choose an option.</p>
        <div className="ve-review-choice">
          <button className="primary" disabled={busy||!playable} onClick={()=>{if(window.confirm("Have you watched the video and are you happy with it? Final approval completes your request and uses 1 video credit."))work(()=>command("approve",{confirmed:true}));}}><CheckCircle2 size={18}/> Approve Final</button>
          <button className="ve-outline" disabled={busy||!playable||r.rounds>=r.maxRounds} aria-expanded={needsChange} onClick={()=>setNeedsChange(v=>!v)}><RotateCw size={17}/> Need Change</button>
        </div>
        <small>{Math.max(0,r.maxRounds-r.rounds)} free revisions remaining</small>
        {needsChange&&r.rounds<r.maxRounds&&<div className="ve-change-form"><label>What should we change?<textarea maxLength={4000} value={note} placeholder="Tell us what needs changing…" onChange={e=>setNote(e.target.value)}/></label><button className="primary ve-full" disabled={busy||!note.trim()} onClick={()=>work(()=>command("correct",{note:note.trim()}))}>Send change request</button></div>}
        {r.rounds>=r.maxRounds&&<small>All free revisions used. Contact support for help.</small>}
      </article>}
      {detailTab==="Details" && <Timeline row={r} history={detail.history}/>}
      {(detailTab==="Corrections"||(detailTab==="Details"&&r.status!=="Under Review")) && <article className="ve-panel ve-corrections"><h3><RotateCw size={18}/> Revision rounds <span>{r.rounds} / {r.maxRounds}</span></h3><p>{Math.max(0,r.maxRounds-r.rounds)} free revisions remaining · No extra credit</p>{r.status==="Completed"&&<small>Final video approved. Revisions are available during review only.</small>}{r.remarks&&<p>Editor remarks · {r.remarks}</p>}{detailTab==="Corrections"&&detail.history.filter(h=>h.correction).map((h,i)=><p key={i}>{fmt(h.time)} · {h.correction}</p>)}{detailTab==="Corrections"&&detail.cursor&&<small>Older revision history is available in History.</small>}</article>}
      {detailTab==="Details" && <details className="ve-panel ve-info-expand"><summary>Request information</summary><dl className="ve-info"><dt>Request ID</dt><dd>{r.id}</dd><dt>Category</dt><dd>{r.category} {r.other}</dd><dt>Customer</dt><dd>{r.name} · {r.mobile}</dd><dt>Company / state</dt><dd>{r.company} · {r.state}</dd><dt>Submitted</dt><dd>{fmt(r.created)}</dd><dt>Instructions</dt><dd className="note">{r.instructions}</dd></dl></details>}
      {detailTab==="Videos"&&<article className="ve-panel"><h3>Raw clips</h3>{r.rawDeleted?<p>Originals deleted</p>:(r.files||[]).map((f,i)=><div className="ve-raw-file" key={i}><Film size={20}/><span>{f.name}<small>{(f.size/1e6).toFixed(1)} MB</small></span></div>)}{r.rawCleanupPending&&<p>Raw video cleanup pending.</p>}</article>}
      {detailTab==="Details"&&r.status==="Submitted"&&<button className="ve-danger ve-full" disabled={busy} onClick={()=>{const reason=window.prompt("Why are you cancelling this request?");if(reason?.trim()&&window.confirm("Cancel this request and permanently remove its raw clips?"))work(()=>command("cancel",{note:reason}));}}>Cancel request</button>}
      {detailTab==="Activity"&&<article className="ve-panel"><h3>Request history</h3><ol className="ve-history">{detail.history.map((h,i)=><li key={i}><strong>{h.status||h.action}{h.version?" · v"+h.version:""}</strong><small>{fmt(h.time)}</small>{h.correction||h.remarks||h.reason||""}</li>)}</ol>{detail.cursor&&<button disabled={busy} onClick={()=>work(async()=>{const older=await api("details",{id:r.id,cursor:detail.cursor});setDetail({...detail,history:[...detail.history,...older.history],cursor:older.cursor});})}>Earlier history</button>}</article>}
      <Support info={info} id={r.id}/>
    </div> : <>
      {!b.eligible && <div className="ve-hero"><div><h1>Video Editing<br/>Service</h1><p>Get your videos professionally edited by our expert team.</p></div><HeroArt/></div>}
      <div className={`ve-home-body${b.eligible?" ve-home-active":""}`}>
        {!b.eligible && <ServiceBenefits/>}
        <article className={`ve-panel ve-credit${!b.eligible||b.available<=0?" ve-credit-action":""}`}>
          <div className="ve-credit-icon"><Coins size={25}/></div>
          <div className="ve-credit-copy"><strong>Video Credits</strong><div><b>{b.available}</b> Credits Available</div></div>
          {b.eligible && b.available>0 ? <Link className="ve-outline ve-buy" to="/subscription">Manage Plan</Link> : !b.eligible ? <ActivateVideoButton onBrowserLaunch={() => { membershipInterest.current = true; }}/> : <button type="button" className="primary ve-credit-cta" onClick={activateMembership}><Crown size={19} aria-hidden="true"/> {isAppWebView() ? "Membership Info" : "Buy Credits"}</button>}
        </article>
        {b.eligible&&b.available>0&&<button className="primary ve-new-request" onClick={()=>newForm(true)}><Plus size={23}/> New Video Request</button>}
        <div className="ve-list-heading"><h2>My Requests</h2><select aria-label="Filter requests by status" disabled={busy} value={status} onChange={e=>{const v=e.target.value;filter(v);setRows([]);page(null);setPageError("");work(()=>list(v));}}><option value="">All statuses</option>{info.statuses.map(s=><option key={s}>{s}</option>)}</select></div>
        <div className="ve-panel ve-request-list" aria-busy={busy}>{rows.map(row=><div className="ve-request-item" key={row.id}><button className="ve-request-card" disabled={busy} onClick={()=>work(()=>open(row.id))}><span className="ve-thumb">{row.thumbnail?<img src={row.thumbnail} alt="Original clip thumbnail" loading="lazy"/>:<Film size={24}/>} {row.version>0&&["Completed","Under Review"].includes(row.status)&&<span className="ve-play"><Play size={13} fill="currentColor"/></span>}{row.duration>0&&<small className="ve-duration">{duration(row.duration)}</small>}</span><span className="ve-card-copy"><strong>#{row.id}</strong><span>{row.category}</span><small>{date(row.created)}</small><Status value={row.status}/></span><ChevronRight size={20} className="ve-chevron"/></button>{row.version>0&&["Completed","Under Review"].includes(row.status)&&<div className="ve-card-actions"><button disabled={busy} onClick={()=>work(()=>open(row.id,true))}><Play size={15}/> Preview video</button>{row.status==="Completed"&&<button disabled={busy} onClick={()=>download(row.id)}><Download size={15}/> Download</button>}</div>}</div>)}{!rows.length&&<div className="ve-empty"><Clapperboard size={34}/><strong>{busy?"Loading requests…":"No requests yet"}</strong><small>{busy?"":"Your video requests will appear here."}</small></div>}</div>
        {cursor&&<div className="ve-page-boundary" ref={loadBoundary} aria-busy={loadingMore}>
          {pageError&&<small role="alert">{pageError}</small>}
          <button type="button" className="ve-outline ve-page-next" disabled={busy} onClick={loadMore}>{loadingMore?"Loading requests…":pageError?"Retry loading requests":"Load more requests"}{!loadingMore&&<ChevronRight size={15}/>}</button>
        </div>}
        <article className="ve-panel ve-how"><h3>How It Works?</h3><div className="ve-how-steps">{[[CloudUpload,"Upload","Your Video"],[SlidersHorizontal,"Our Team","Edits It"],[Film,"Receive","Final Video"]].map(([Icon,a,b],i)=><div key={a}><span><Icon size={26}/></span><strong>{a}</strong><small>{b}</small>{i<2&&<ChevronRight className="ve-how-arrow" size={19}/>}</div>)}</div></article>
        {b.eligible && <ServiceBenefits/>}
        <Support info={info}/>
      </div>
    </>)}
  </main>;
}
