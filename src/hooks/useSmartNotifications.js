import { useEffect, useLayoutEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router";
import { reportAppUse } from "../services/whatsAppPreference";
import { toast } from "@heroui/react";
import { useGeneralData } from "../Context/GeneralContext";
import { useAuth } from "../Auth/AuthContext";
import { useSelectedCompany } from "../Context/SelectedCompanyContext";
import { VERIFIED_USER_CHANGED_EVENT } from "../utils/authStorage";
import { matchPushDesign, pushTarget } from "../utils/pushTarget";
import { hasMlmProfileInStorage } from "../utils/companyStorage";
import { rememberEditorBackTarget } from "../utils/editorNavigation";
import { storeEditorTemplateSeed } from "../utils/editorTemplateSelection";
import { fetchGeneralTypeCatalog, fetchMlmTypeCatalog, fetchTemplateCatalogById } from "../pages/Homepage/Component/Services/templateCdnService";
import { refreshPushDevice, releasePushDevice } from "../services/pushDevice";

const PENDING = "mlmlive.push.open";
async function resolve(target, companyId) {
  // Initial CDN sync publishes complete type buckets but individual detail files
  // only for festivals. Reuse the editor bucket for all other design types.
  let template;
  if (target.type && target.type !== "Festival") {
    const request = target.mainType === "MLM" ? fetchMlmTypeCatalog(companyId, target.type)
      : fetchGeneralTypeCatalog(target.type);
    const items = await request.catch(() => null);
    template = items?.find(t => t.id === target.template);
  } else {
    template = await fetchTemplateCatalogById(target.template).catch(() => null);
  }
  const match = await matchPushDesign(template, target, companyId);
  if (match) return match;
  const [{ doc, getDoc }, { db }, { COLLECTIONS }] = await Promise.all([
    import("firebase/firestore"), import("@firebase-config"), import("../collections"),
  ]);
  const ref = doc(db, COLLECTIONS.MLMTEMPLATE, target.template);
  const record = await getDoc(ref);
  return record.exists() ? matchPushDesign({ ...record.data(), id: record.id }, target, companyId) : null;
}
export function useSmartNotifications(ready) {
  const { user, loading, sessionExpiresAt } = useAuth();
  const { selectedCompany, loading: companyLoading } = useSelectedCompany();
  const { setSelType } = useGeneralData();
  const companyId = selectedCompany?.id || "";
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const uid = user?.uid;
  const waiting = useRef(null);
  useEffect(()=>{
    if(!uid||loading||!ready)return;
    const note=()=>reportAppUse(uid);
    note();
    window.addEventListener("mlmlive-membership-resume",note);
    document.addEventListener("visibilitychange",note);
    return ()=>{window.removeEventListener("mlmlive-membership-resume",note);document.removeEventListener("visibilitychange",note)};
  },[ready,uid,loading,pathname]);
  useLayoutEffect(() => {
    if (pathname === "/logout") {
      sessionStorage.removeItem(PENDING); waiting.current = null; return;
    }
    if (pathname !== "/") return;
    const target = pushTarget(search);
    if (target) {
      waiting.current = { ...target, until: Date.now() + 1800000 };
      try { sessionStorage.setItem(PENDING, JSON.stringify(waiting.current)); } catch { /* Memory fallback */ }
    } else {
      try { waiting.current = JSON.parse(sessionStorage.getItem(PENDING)); } catch { /* Memory fallback */ }
    }
  }, [pathname, search]);

  useEffect(() => {
    if (loading || companyLoading) return;
    let retry, disposed = false;
    const bind = () => {
      clearTimeout(retry);
      const work = () => uid ? refreshPushDevice(companyId, sessionExpiresAt) : releasePushDevice();
      work().catch(() => { if (!disposed) retry = setTimeout(() => work().catch(() => {}), 15000); });
    };
    bind();
    window.addEventListener("mlmlive:push-device", bind);
    window.addEventListener(VERIFIED_USER_CHANGED_EVENT, bind);
    window.addEventListener("online", bind);
    return () => {
      disposed = true;
      clearTimeout(retry);
      window.removeEventListener("mlmlive:push-device", bind);
      window.removeEventListener(VERIFIED_USER_CHANGED_EVENT, bind);
      window.removeEventListener("online", bind);
    };
  }, [uid, loading, companyLoading, companyId, sessionExpiresAt]);

  useEffect(() => {
    const target = waiting.current;
    if (!target || pathname !== "/" || !ready || loading || companyLoading || !uid) return;
    const clear = () => {
      waiting.current = null;
      try { sessionStorage.removeItem(PENDING); } catch { /* No persistent copy */ }
    };
    if (!(target.until > Date.now()) || !pushTarget(new URLSearchParams({
      pushTemplate: target.template || "", pushGraphic: target.graphic || "",
    }))) { clear(); return; }
    // Normal login and company/profile guards run first. Resume on return to Home.
    if (!companyId) return;
    if (!hasMlmProfileInStorage()) {
      navigate("/mlmprofile", { replace: true });
      return;
    }
    let cancelled = false;
    resolve(target, companyId).then(selection => {
      if (cancelled) return;
      if (!selection) throw Error("unavailable");
      const { template, selectedGraphic } = selection;
      const seed = storeEditorTemplateSeed(selection);
      const selected = {
        id: template.id, MainType: template.MainType, type: template.SelectType,
        Subtype: template.Subtype || "", serial: template.serial || 0,
        ShowCaseForm: template.ShowCaseForm, suggestionImage: selectedGraphic.suggestionImage || "",
        selectedGraphicKey: seed.selectedGraphicKey, templateFlowReturnTarget: "/",
      };
      localStorage.setItem("selType", JSON.stringify(selected));
      setSelType(selected);
      rememberEditorBackTarget("/", selected);
      clear();
      navigate("/editor", { replace: true, state: { editorBackTarget: "/" } });
    }).catch(() => {
      if (cancelled) return;
      clear();
      toast.danger("This design is unavailable. Please choose another design.");
      navigate("/", { replace: true });
    });
    return () => { cancelled = true; };
  }, [uid, loading, companyLoading, companyId, pathname, search, ready, navigate, setSelType]);
  return !!(ready && uid && !loading && pathname === "/" && pushTarget(search));
}
