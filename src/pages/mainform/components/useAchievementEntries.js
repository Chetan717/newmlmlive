import { useEffect, useState } from "react";
import { doc, getDoc } from "firebase/firestore";
import { db } from "@firebase-config";
import { COLLECTIONS } from "../../../collections";
import { fetchTemplateCatalogById } from "../../Homepage/Component/Services/templateCdnService";
import { useSelectedCompany } from "../../../Context/SelectedCompanyContext";
import { usableAwards } from "../../../utils/achievementB.mjs";

export default function useAchievementEntries(templateId, embedded) {
  const { selectedCompany } = useSelectedCompany();
  const companyId = selectedCompany?.id;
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
      const owner = template?.Company || template?.company;
      if (template?.MainType !== "General" && owner && owner !== companyId) {
        if (current) setResult({ templateId, companyId, rows: [] });
        return;
      }
      if (current) setResult({ templateId, companyId, rows: usableAwards(template?.achievementEntries) });
    }
    load().catch(() => { if (current) setResult({ templateId, companyId, error: true }); });
    return () => { current = false; };
  }, [templateId, embedded, attempt, companyId]);
  if (Array.isArray(embedded)) return { rows: usableAwards(embedded) };
  if (result?.templateId !== templateId || result?.companyId !== companyId) return { rows: [], loading: true };
  return { ...result, rows: result?.rows || [], retry: () => { setResult(null); retry(n => n + 1); } };
}
