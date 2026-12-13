import PageLoading from "../../components/PageLoading";
import { useEffect, useState } from "react";
import { Link, Navigate, useLocation } from "react-router";
import { useAuth } from "../../Auth/AuthContext";
import {
  getMlmProfileFromStorage,
  hasMlmProfileInStorage,
  saveMlmProfileToStorage,
} from "../../utils/companyStorage";
import { isCompanyChangeRequest } from "../../utils/companyChangePolicy";
import { getVerifiedMlmProfile } from "../../utils/mlmProfileVerification";
import { useSelectedCompany } from "../../Context/SelectedCompanyContext";
import {
  getProfileCompanyIdentity,
  hasCompleteCompanyIdentity,
} from "../../utils/mlmProfileCompanyIdentity";
import { isDemoProfile } from "../../utils/demoCompanyAccess";
import { isProfileDeletedNavigation } from "../../utils/profileDeletionNavigation";

export default function ProtectSelectComp({ children }) {
  const location = useLocation();
  const { user, identity, loading } = useAuth();
  const { selectedCompany, loading: companyLoading, demoAllowed, companyUnavailable, refreshCompany } = useSelectedCompany();
  const storedProfile = getMlmProfileFromStorage();
  const hasMlmProfile = hasMlmProfileInStorage();
  const needsCompanyRepair =
    hasMlmProfile &&
    !hasCompleteCompanyIdentity(getProfileCompanyIdentity(storedProfile));
  const isChangeRequest = isCompanyChangeRequest(location.search);
  const isPostDeleteSelection = isProfileDeletedNavigation(location.state);
  const [changeAccess, setChangeAccess] = useState("idle");

  useEffect(() => {
    if (!isChangeRequest) {
      setChangeAccess("idle");
      return;
    }
    if (loading || companyLoading || companyUnavailable || !user) return;

    if (hasMlmProfile) {
      setChangeAccess("locked");
      return;
    }

    const mobile = identity?.mobileNo;
    if (!mobile) {
      setChangeAccess("locked");
      return;
    }

    let cancelled = false;
    setChangeAccess("checking");

    getVerifiedMlmProfile(user.uid, mobile)
      .then((profile) => {
        if (cancelled) return;
        if (profile) {
          if (!demoAllowed && isDemoProfile(profile)) {
            void refreshCompany().catch(() => {});
            return;
          }
          saveMlmProfileToStorage(profile);
          setChangeAccess("locked");
        } else {
          setChangeAccess("allowed");
        }
      })
      .catch(() => {
        // A failed verification must never unlock company changes.
        if (!cancelled) setChangeAccess("locked");
      });

    return () => {
      cancelled = true;
    };
  }, [
    companyLoading,
    companyUnavailable,
    demoAllowed,
    refreshCompany,
    hasMlmProfile,
    identity?.mobileNo,
    isChangeRequest,
    loading,
    user,
  ]);

  if (loading) return <PageLoading />;
  if (!user) return <Navigate to="/login" replace />;

  // An existing locked profile must not be deleted or silently reassigned.
  // Keep the company name, contacts and artwork out of this screen.
  if (companyUnavailable || (!companyLoading && !demoAllowed && isDemoProfile(storedProfile))) {
    return (
      <main className="grid min-h-[100dvh] place-content-center gap-4 bg-background p-6 text-center text-foreground">
        <h1 className="text-xl font-semibold">Company unavailable</h1>
        <p className="max-w-sm text-sm">Please retry. If this continues, contact support to check your profile.</p>
        <button type="button" disabled={companyLoading} className="rounded-xl bg-accent p-3 text-accent-foreground"
          onClick={() => void refreshCompany().catch(() => {})}>{companyLoading ? "Checking…" : "Retry"}</button>
        <a className="font-medium text-accent" href="https://wa.me/919341947815" target="_blank" rel="noopener noreferrer">Contact support</a>
        <Link className="text-sm underline" to="/logout" replace>Log out</Link>
      </main>
    );
  }

  // Profile deletion already cleared the company/profile state before this
  // navigation is issued. Do not let a stale company bootstrap/loading render
  // hide Select Company during that transition, otherwise the route can appear
  // completely blank until another navigation happens.
  if (isPostDeleteSelection) return children;

  if (companyLoading) return <PageLoading label="Loading company…" />;

  if (isChangeRequest) {
    if (hasMlmProfile || changeAccess === "locked") {
      return <Navigate to="/mlmprofile" replace />;
    }
    if (changeAccess !== "allowed") return <PageLoading label="Checking profile…" />;
    return children;
  }

  // A legacy/corrupt profile is allowed through only for a one-time company
  // identity repair. This is separate from the normal company-change mode,
  // which stays locked for every existing MLM Profile.
  if (needsCompanyRepair) return children;

  if (selectedCompany) {
    return <Navigate to="/" replace />;
  }

  return children;
}
