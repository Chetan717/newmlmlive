import PageLoading from "../../components/PageLoading";
import { useEffect, useState } from "react";
import { Navigate } from "react-router";
import { useAuth } from "../../Auth/AuthContext";
import { isDemoProfile } from "../../utils/demoCompanyAccess";
import {
  getMlmProfileFromStorage,
  hasMlmProfileInStorage,
  saveMlmProfileToStorage,
} from "../../utils/companyStorage";
import { getVerifiedMlmProfile } from "../../utils/mlmProfileVerification";
import { useSelectedCompany } from "../../Context/SelectedCompanyContext";
import {
  getProfileCompanyIdentity,
  hasCompleteCompanyIdentity,
} from "../../utils/mlmProfileCompanyIdentity";

export default function ProtectMlmProfile({ children, requireProfile = false }) {
  const { user, identity, loading } = useAuth();
  const { selectedCompany, loading: companyLoading, demoAllowed, companyUnavailable, refreshCompany } = useSelectedCompany();
  const [attempt, retry] = useState(0);
  const [verification, setVerification] = useState(null);
  const scope = JSON.stringify([attempt, user?.uid, identity?.mobileNo, selectedCompany?.id]);
  const serverProfileState = verification?.scope === scope ? verification.status : "checking";
  const storedProfile = getMlmProfileFromStorage();
  const hasMlmProfile = hasMlmProfileInStorage();
  const needsCompanyRepair =
    hasMlmProfile &&
    !hasCompleteCompanyIdentity(getProfileCompanyIdentity(storedProfile));

  useEffect(() => {
    if (!requireProfile || loading || companyLoading || !user || !selectedCompany) return;
    let cancelled = false;
    const setServerProfileState = status => setVerification({ scope, status });

    const verifyProfile = async () => {
      const mobile = identity?.mobileNo;
      if (!mobile) {
        if (!cancelled) setServerProfileState("missing");
        return;
      }

      try {
        const profile = await getVerifiedMlmProfile(user.uid, mobile);
        if (cancelled) return;
        if (!profile) {
          setServerProfileState("missing");
          return;
        }
        if ((!demoAllowed && isDemoProfile(profile)) ||
            (hasCompleteCompanyIdentity(profile) && getProfileCompanyIdentity(profile).companyId !== selectedCompany.id)) {
          // Re-resolve the company's current document before opening the editor.
          await refreshCompany();
          return;
        }
        saveMlmProfileToStorage(profile);
        setServerProfileState(
          hasCompleteCompanyIdentity(getProfileCompanyIdentity(profile))
            ? "verified"
            : "company-repair-required",
        );
      } catch (error) {
        
        if (!cancelled) setServerProfileState("error");
      }
    };

    verifyProfile();
    return () => { cancelled = true; };
  }, [loading, companyLoading, demoAllowed, identity?.mobileNo, refreshCompany, requireProfile, scope, selectedCompany, user]);

  if (loading || companyLoading) return <PageLoading label="Loading profile…" />;
  if (!user) return <Navigate to="/login" replace />;
  if (companyUnavailable || !selectedCompany || (!demoAllowed && isDemoProfile(storedProfile))) {
    return <Navigate to="/selectcomp" replace />;
  }
  if (requireProfile && serverProfileState === "checking") return <PageLoading label="Checking profile…" />;
  if (
    (requireProfile && serverProfileState === "company-repair-required") ||
    (!requireProfile && needsCompanyRepair)
  ) {
    return <Navigate to="/selectcomp" replace />;
  }
  if (requireProfile && serverProfileState === "verified") return children;
  if (requireProfile && serverProfileState === "error") {
    return (
      <main className="grid min-h-[100dvh] place-content-center gap-3 bg-background p-6 text-center text-foreground">
        <p role="alert">Couldn’t verify your profile. Check your connection.</p>
        <button type="button" className="min-h-[44px] rounded-xl bg-accent px-4 font-semibold text-white"
          onClick={() => retry(value => value + 1)}>Retry</button>
        <a className="py-3 underline" href="/">Back to Home</a>
      </main>
    );
  }
  if (requireProfile && serverProfileState === "missing") {
    return <Navigate to="/mlmprofile" replace />;
  }
  return children;
}
