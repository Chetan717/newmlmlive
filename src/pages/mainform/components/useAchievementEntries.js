import { useEffect, useState } from "react";
import { doc, getDoc } from "firebase/firestore";
import { db } from "@firebase-config";
import { COLLECTIONS } from "../../../collections";
import { fetchTemplateCatalogById } from "../../Homepage/Component/Services/templateCdnService";
import { usableAwards } from "../../../utils/achievementB.mjs";

export default function useAchievementEntries(templateId, embedded) {
  const [result, setResult] = useState(null);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    if (!templateId || Array.isArray(embedded)) return;
    let current = true;
    async function load() {
      let template = await fetchTemplateCatalogById(templateId).catch(() => null);
      if (!Array.isArray(template?.achievementEntries)) {
        template = (await getDoc(doc(db, COLLECTIONS.MLMTEMPLATE, templateId))).data();
      }
      if (current) setResult({ templateId, rows: usableAwards(template?.achievementEntries) });
    }
    load().catch(() => { if (current) setResult({ templateId, error: true }); });
    return () => { current = false; };
  }, [templateId, embedded, attempt]);
  if (Array.isArray(embedded)) return { rows: usableAwards(embedded) };
  if (result?.templateId !== templateId) return { rows: [], loading: true };
  return { ...result, rows: result?.rows || [], retry: () => { setResult(null); retry(n => n + 1); } };
}
