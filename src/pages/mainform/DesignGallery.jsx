import RankBGrid, {FormatFilter} from "../Editor/components/RankBGrid";
import { webRankBLists, RANK_B_REELS_ENABLED } from "../Editor/rankB";
import React, {useEffect, useRef, useState} from "react";
import {useNavigate} from "react-router";
import {Play, ImageOff} from "lucide-react";
import {useGeneralData} from "../../Context/GeneralContext";
import {useSelectedCompany} from "../../Context/SelectedCompanyContext";
import {AllTemplateGraphicsService} from "../Homepage/Component/Services/Alltemplateservice";
import {fetchTemplateCatalogById} from "../Homepage/Component/Services/templateCdnService";
import {preloadImage} from "../Homepage/Component/templateCacheUtils";
import PremiumTemplateBadge from "../../components/PremiumTemplateBadge";
import {isPremiumTemplate} from "../../utils/templatePremium";
import {rememberEditorBackTarget} from "../../utils/editorNavigation";
import {getEditorGraphicSelectionKey, storeEditorTemplateSeed} from "../../utils/editorTemplateSelection";
import {graphicLinks, matchesTile, rememberedTile, rememberTile, videoSource} from "../../utils/designFlow";
import {skipsDesignGallery} from "../../utils/templateTileNavigation";
import {readSelectedTemplate} from "../Editor/editorConfig/editorPreferences";

function Preview({graphic:g,index,template,onChoose}) {
  const [failed,setFailed] = useState(false);
  const video = videoSource(g);
  const src = failed ? g.url : g.suggestionImage || g.url;
  return <button type="button" aria-label={`Choose design ${index+1}`} onClick={()=>onChoose(g)}
    onPointerDown={()=>g.url && preloadImage(g.url)}
    className="relative aspect-square w-full overflow-hidden rounded-2xl border border-border bg-default shadow-sm active:scale-[.98] focus-visible:ring-2 focus-visible:ring-accent"
    style={g.rankBFormat ? {height:"100%",width:"100%",aspectRatio:g.rankBFormat==="reel"?"9 / 16":"1 / 1"} : {contentVisibility:"auto", containIntrinsicSize:"160px 160px"}}>
    {src && failed !== "error" ?
      <img className="size-full object-contain" src={src} alt="" decoding="async" loading={index<6?"eager":"lazy"}
        onError={()=>setFailed(src===g.url || !g.url ? "error" : true)}/> :
      video ? <video className={g.rankBFormat === "reel" ? "size-full object-contain" : "size-full object-cover"} src={video} muted playsInline preload="metadata"/> :
        <ImageOff className="mx-auto text-muted-foreground"/>}
    {isPremiumTemplate(template) ? <PremiumTemplateBadge template={template}/> :
      <span className="absolute left-2 top-2 rounded-full bg-accent px-2 py-1 text-[10px] font-bold text-white">FREE</span>}
    {RANK_B_REELS_ENABLED && g.rankBFormat && <span className="absolute bottom-2 left-2 rounded bg-black/75 px-2 py-1 text-xs text-white">{g.rankBFormat==="reel"?"9:16":"1:1"}</span>}
    {video && <span className="absolute bottom-2 right-2 rounded-full bg-black/60 p-2 text-white"><Play size={15} fill="currentColor"/></span>}
  </button>;
}

export default function DesignGallery() {
  const {selectedCompany} = useSelectedCompany();
  const {setSelType} = useGeneralData();
  const navigate = useNavigate();
  const [selection] = useState(readSelectedTemplate);
  const companyId = selectedCompany?.id || "";
  const [attempt,retry] = useState(0);
  const [result,setResult] = useState(()=>({tile:rememberedTile(selection,companyId),companyId}));
  const opening = useRef(false);
  const tile = result.companyId===companyId ? result.tile : null;
  const graphics = React.useMemo(() => graphicLinks(tile),[tile]);
  const rankB = selection.type === "Rank_Promotion_B";
  const [media, setMedia] = useState("image");
  const groups = React.useMemo(() => rankB ? webRankBLists(graphics) : null, [rankB, graphics]);
  const tab = groups?.[media].length ? media : media === "video" ? "image" : "video";
  const [size,setSize]=useState("all");
  const list=rankB ? groups[tab] : graphics;
  const filter=rankB && list.some(g=>g.rankBFormat===size)?size:"all";
  const visible=React.useMemo(()=>filter==="all"?list:list.filter(g=>g.rankBFormat===filter),[list,filter]);
  const direct = skipsDesignGallery(selection.type);
  useEffect(()=>{
    // A tab restored on the old gallery URL should skip it on Back too.
    if (direct) {
      rememberEditorBackTarget("/", selection);
      navigate("/editor", {replace:true, state:{editorBackTarget:"/"}});
      return;
    }
    let live=true;
    if(tile || (!companyId && selection.MainType==="MLM")) return;
    async function load() {
      const data = await AllTemplateGraphicsService(selection.type, companyId);
      if (!live) return;
      let found = data.find(t=>matchesTile(t,selection,companyId));
      // Some compact Home responses only contain a showcase thumbnail.
      if (!graphicLinks(found).length && selection.id) {
        const full = await fetchTemplateCatalogById(selection.id);
        if (full?.Active === true && full?.Launched === true && matchesTile(full,selection,companyId)) {
          found = {...full, type:selection.type};
        }
      }
      if (!live) return;
      if(found) rememberTile(found,selection,companyId);
      setResult({companyId,tile:found,empty:!graphicLinks(found).length});
    }
    load().catch(()=>{ if(live) setResult({companyId,error:true}); });
    return ()=>{live=false};
  },[companyId,selection,attempt,tile,direct,navigate]);
  if (direct) return null;
  const choose = graphic => {
    if(opening.current) return;
    opening.current=true;
    try {
      const source = rankB ? graphics.find(row => getEditorGraphicSelectionKey(row) === graphic.rankBKey) : graphic;
      if (!source) throw new Error("Design unavailable");
      const next={...selection, ...(rankB ? {rankBFormat: graphic.rankBFormat, rankBMedia: tab} : {}),
        selectedGraphicKey:getEditorGraphicSelectionKey(source,tile.id),
        suggestionImage:graphic.suggestionImage||"",achievementEntries:tile.achievementEntries || selection.achievementEntries};
      const {_template,...chosen}=source;
      localStorage.setItem("selType",JSON.stringify(next));
      setSelType(next);
      storeEditorTemplateSeed({template:{...tile,...next,GraphicsLink:graphics},selectedGraphic:chosen,companyId,maxItems:graphics.length});
      rememberEditorBackTarget("/mlmform",next);
      navigate("/editor",{state:{editorBackTarget:"/mlmform"}});
    } catch {
      opening.current=false;
      setResult(old=>({...old,saveError:true}));
    }
  };
  return <main className="mx-auto flex h-full max-w-xl flex-col px-4" aria-label="Choose a design">
    <header className="flex items-center justify-between py-4">
      <h2 className="text-lg font-bold">Choose a design</h2>
      {!!graphics.length && <span className="text-sm font-semibold text-muted-foreground">{visible.length} {visible.length===1?"design":"designs"}</span>}
    </header>
    {result.saveError && <p role="alert" className="mb-2 text-danger">Could not open the design. Check device storage and retry.</p>}
    {rankB && !!visible.length && <div className="mb-3 flex shrink-0 gap-1 rounded-xl bg-muted/50 p-1">
      {["image", "video"].map(key => <button key={key} type="button"
        className="min-h-10 flex-1 rounded-lg font-semibold capitalize aria-pressed:bg-default aria-pressed:text-accent disabled:opacity-40"
        disabled={!groups[key].length} aria-pressed={tab===key} onClick={()=>{setMedia(key); if(!groups[key].some(g=>g.rankBFormat===filter))setSize("all");}}>{key}</button>)}
    </div>}
    {RANK_B_REELS_ENABLED && rankB && !!list.length && <FormatFilter value={filter} items={list} onChange={setSize}/>}
    {rankB && visible.length ? <RankBGrid key={tab+filter} large items={visible}
      renderTile={(graphic,index)=><Preview key={tab+index} {...{graphic,index,template:tile,onChoose:choose}}/>}/> :
     visible.length ? <section className="grid min-h-0 grid-cols-2 gap-3 overflow-y-auto hide-scrollbar pb-8" style={{gridAutoRows:"max-content"}}>
      {visible.map((graphic,index)=><Preview key={tab+index} {...{graphic,index,template:tile,onChoose:choose}}/>)}
    </section> : result.error || result.empty || tile ?
      <div role="status" className="my-12 text-center"><p>{result.empty || tile?"No designs available for this template.":"Could not load designs."}</p>
      <button type="button" className="mt-4 rounded-full bg-accent px-6 py-3 text-white" onClick={()=>{setResult({companyId});retry(n=>n+1)}}>Try again</button></div> :
      <div role="status" aria-label="Loading designs" className="grid grid-cols-2 gap-3 overflow-hidden">{Array.from({length:6},(_,i)=><div key={i} className="aspect-square animate-pulse rounded-2xl bg-default"/>)}</div>}
  </main>;
}
