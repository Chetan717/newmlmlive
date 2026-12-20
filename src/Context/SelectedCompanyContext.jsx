import {
  deleteDoc,
  doc,
  getDoc,
  updateDoc,
} from "firebase/firestore";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { auth, db } from "@firebase-config";
import { useAuth } from "../Auth/AuthContext";
import { COLLECTIONS } from "../collections";
import {
  clearCompanyScopedStorage,
  clearMlmProfileStorage,
  getMlmProfileFromStorage,
  saveMlmProfileToStorage,
} from "../utils/companyStorage";
import { COMPANY_SELECTION_LOCKED_CODE } from "../utils/companyChangePolicy";
import {
  clearPendingCompanySelection,
  readPendingCompanySelection,
  savePendingCompanySelection,
} from "../utils/companySelectionStorage";
import {
  getVerifiedMlmProfile,
  invalidateVerifiedMlmProfileCache,
} from "../utils/mlmProfileVerification";
import { invalidateCompanyTemplateState } from "../utils/companyTemplateState";
import {
  getProfileCompanyIdentity,
  getSelectedCompanyIdentity,
  hasCompleteCompanyIdentity,
} from "../utils/mlmProfileCompanyIdentity";

import { hasDemoAccess, isDemoCompany, isDemoProfile } from "../utils/demoCompanyAccess";

const SelectedCompanyContext = createContext({
  demoAllowed: false,
  companyUnavailable: false,
  selectedCompany: null,
  loading: true,
  selectCompany: async () => {},
  refreshCompany: async () => {},
  clearCompanySelection: async () => {},
  deleteProfileAndCompanySelection: async () => {},
});

const pendingCompanyReads = new WeakMap();
function companyRead(companyId) {
  const user = auth.currentUser;
  const read = () => getDoc(doc(db, COLLECTIONS.MLMCOMP, companyId));
  if (!user) return read();
  if (!pendingCompanyReads.has(user)) pendingCompanyReads.set(user, new Map());
  const reads = pendingCompanyReads.get(user);
  if (reads.has(companyId)) return reads.get(companyId);
  const result = read().finally(() => reads.delete(companyId));
  reads.set(companyId, result);
  return result;
}

async function readCompany(companyId, fallbackCompanyName = "") {
  if (!companyId) return null;
  const snapshot = await companyRead(companyId);
  if (!snapshot.exists()) return null;

  const data = snapshot.data() || {};
  const identity = getSelectedCompanyIdentity({
    ...data,
    // The Firestore document id must win over any stale/null `id` data field.
    id: snapshot.id,
    companyName: data.companyName || fallbackCompanyName,
  });
  return {
    ...data,
    id: identity.companyId,
    name: identity.companyName,
  };
}

async function repairMlmProfileCompanyIdentity(profile, company) {
  const profileId = String(profile?.id || "").trim();
  const companyIdentity = getSelectedCompanyIdentity(company);
  if (!profileId || !hasCompleteCompanyIdentity(companyIdentity)) {
    throw new Error("A valid MLM Profile and selected company are required.");
  }

  const patch = {
    companyId: companyIdentity.companyId,
    companyName: companyIdentity.companyName,
  };
  await updateDoc(doc(db, COLLECTIONS.MLMPROFILES, profileId), patch);

  const repairedProfile = { ...profile, ...patch, id: profileId };
  invalidateVerifiedMlmProfileCache();
  return repairedProfile;
}

export function SelectedCompanyProvider({ children }) {
  const { user, identity, loading: authLoading } = useAuth();
  const demoAllowed = useMemo(() => hasDemoAccess(user, identity), [user, identity]);
  const account = JSON.stringify([user?.uid, identity?.mobileNo, demoAllowed]);
  const activeAccount = useRef(account);
  const [companyUnavailable, setCompanyUnavailable] = useState(false);
  const [selectedCompany, setSelectedCompany] = useState(null);
  const [loading, setLoading] = useState(true);
  const selectionRequestVersionRef = useRef(0);
  const selectedCompanyIdRef = useRef("");

  const commitSelectedCompany = useCallback((company, reason) => {
    const previousCompanyId = selectedCompanyIdRef.current;
    const nextCompanyId = company?.id || "";

    // The sales form can open a preview before the full editor fetch runs.
    // Do not re-use a preview from a different account's company.
    if (nextCompanyId && previousCompanyId !== nextCompanyId) {
      try {
        const seed = JSON.parse(sessionStorage.getItem("editorTemplateSeed") || "null");
        if (seed?.companyId && seed.companyId !== nextCompanyId) {
          sessionStorage.removeItem("editorTemplateSeed");
          localStorage.removeItem("selType");
        }
      } catch { /* Storage may be disabled in a WebView. */ }
    }

    if (previousCompanyId !== nextCompanyId) {
      // Home and All Templates are keep-alive pages. Invalidate their React
      // and service caches synchronously so the previous company's templates
      // cannot flash or be restored by an older in-flight request.
      invalidateCompanyTemplateState({
        previousCompanyId,
        nextCompanyId,
        reason,
      });
      selectedCompanyIdRef.current = nextCompanyId;
    }

    setSelectedCompany(company);
    return company;
  }, []);

  useEffect(() => {
    // Remove the old unscoped object. New pending selections contain only a
    // company id and are namespaced by the Firebase-verified UID.
    try { localStorage.removeItem("selectedCompany"); } catch {}
    try { sessionStorage.removeItem("selectedCompany"); } catch {}
  }, []);

  // Hide a previous account synchronously. Old async reads may still finish,
  // but must not restore its profile, caches or company after an account switch.
  useLayoutEffect(() => {
    const switched = activeAccount.current !== account;
    activeAccount.current = account;
    if (switched) {
      selectionRequestVersionRef.current += 1;
      if (selectedCompanyIdRef.current) clearCompanyScopedStorage();
      setLoading(true);
      setCompanyUnavailable(false);
      commitSelectedCompany(null, "account-changed");
    }
    if (!authLoading && !demoAllowed && isDemoProfile(getMlmProfileFromStorage())) {
      clearCompanyScopedStorage();
    }
  }, [account, authLoading, commitSelectedCompany, demoAllowed]);

  const denyCompany = useCallback((locked) => {
    clearPendingCompanySelection(user?.uid);
    clearCompanyScopedStorage();
    setCompanyUnavailable(locked);
    commitSelectedCompany(null, "company-unavailable");
    return null;
  }, [commitSelectedCompany, user?.uid]);

  const loadSelection = useCallback(async () => {
    if (account !== activeAccount.current) return null;
    const requestVersion = ++selectionRequestVersionRef.current;
    if (!user) {
      if (requestVersion === selectionRequestVersionRef.current) {
        commitSelectedCompany(null, "signed-out");
        setLoading(false);
      }
      return null;
    }

    setLoading(true);
    try {
      // Profile details intentionally live in sessionStorage only, so closing
      // the app clears the browser copy. Rehydrate it from Firestore before
      // Home/Templates become interactive; otherwise an existing account is
      // incorrectly sent to the Update Profile page on its first template tap.
      let verifiedProfile = null;
      if (identity?.mobileNo) {
        // Reuse the shared 2-minute verified-profile cache/request coalescer.
        // Login and company bootstrap often run back-to-back for the same
        // mobile; this keeps Firestore as source of truth while avoiding the
        // duplicate query in that short transition.
        verifiedProfile = await getVerifiedMlmProfile(
          user.uid,
          identity.mobileNo,
        );
        if (requestVersion !== selectionRequestVersionRef.current) return null;
        if (!demoAllowed && isDemoProfile(verifiedProfile)) return denyCompany(true);
      }

      // A completed MLM profile is the server-backed source of truth. Before
      // the profile exists, keep the chosen public company id locally under
      // the verified UID. This avoids relying on an undeployed Firestore
      // collection while still surviving refreshes and app restarts.
      let profileCompanyIdentity = getProfileCompanyIdentity(verifiedProfile);
      const profileCompanyId = profileCompanyIdentity.companyId || null;
      const pendingCompanyId = readPendingCompanySelection(user.uid);
      const companyId = profileCompanyId || pendingCompanyId;

      const company = await readCompany(
        companyId,
        profileCompanyIdentity.companyName,
      );
      if (requestVersion !== selectionRequestVersionRef.current) return null;
      if (!demoAllowed && isDemoCompany(company)) {
        // A pending choice is disposable. A completed company profile is locked.
        return denyCompany(Boolean(profileCompanyId));
      }
      // A missing company document cannot authorize a cached/renamed company.
      if (profileCompanyId && !company) {
        clearMlmProfileStorage();
        setCompanyUnavailable(true);
        return commitSelectedCompany(null, "company-missing");
      }
      setCompanyUnavailable(false);
      if (verifiedProfile) saveMlmProfileToStorage(verifiedProfile);
      else clearMlmProfileStorage();
      if (
        verifiedProfile &&
        company &&
        !hasCompleteCompanyIdentity(profileCompanyIdentity)
      ) {
        verifiedProfile = await repairMlmProfileCompanyIdentity(
          verifiedProfile,
          company,
        );
        if (requestVersion !== selectionRequestVersionRef.current) return null;
        saveMlmProfileToStorage(verifiedProfile);
        profileCompanyIdentity = getProfileCompanyIdentity(verifiedProfile);
      }
      if (hasCompleteCompanyIdentity(profileCompanyIdentity)) {
        clearPendingCompanySelection(user.uid);
      }
      if (!company && companyId && !profileCompanyId) {
        clearPendingCompanySelection(user.uid);
      }
      if (requestVersion === selectionRequestVersionRef.current) {
        commitSelectedCompany(company, "company-loaded");
      }
      return company;
    } catch (error) {
      if (requestVersion === selectionRequestVersionRef.current) {
        setCompanyUnavailable(true);
        commitSelectedCompany(null, "company-load-failed");
      }
      throw error;
    } finally {
      if (requestVersion === selectionRequestVersionRef.current) {
        setLoading(false);
      }
    }
  }, [account, commitSelectedCompany, demoAllowed, denyCompany, identity?.mobileNo, user]);

  useEffect(() => {
    if (authLoading) return;
    loadSelection().catch(() => {});
  }, [authLoading, loadSelection]);

  const selectCompany = useCallback(
    async (company) => {
      if (account !== activeAccount.current || companyUnavailable || (!demoAllowed && isDemoCompany(company))) {
        throw new Error("Company unavailable.");
      }
      const requestVersion = selectionRequestVersionRef.current;
      const companyIdentity = getSelectedCompanyIdentity(company);
      if (!user?.uid || !hasCompleteCompanyIdentity(companyIdentity)) {
        throw new Error("Authenticated user and company are required.");
      }

      if (!identity?.mobileNo) {
        throw new Error("Verified mobile number is required.");
      }

      // Verify the selected ID even when the cached card used an old name.
      // Reuse the resulting company document for the rest of this session.
      const verifiedProfile = await getVerifiedMlmProfile(user.uid, identity.mobileNo);
      if (requestVersion !== selectionRequestVersionRef.current) throw new Error("Session changed.");
      const currentCompany = await readCompany(companyIdentity.companyId);
      if (requestVersion !== selectionRequestVersionRef.current || !currentCompany?.name ||
          !currentCompany.active || !currentCompany.launched ||
          (!demoAllowed && isDemoCompany(currentCompany))) {
        throw new Error("Company unavailable.");
      }
      const normalizedCompany = { ...currentCompany, designation: currentCompany.profile || [] };
      if (verifiedProfile) {
        if (!demoAllowed && isDemoProfile(verifiedProfile)) {
          denyCompany(true);
          throw new Error("Company unavailable.");
        }
        const profileCompanyIdentity = getProfileCompanyIdentity(verifiedProfile);
        if (!hasCompleteCompanyIdentity(profileCompanyIdentity)) {
          const repaired = await repairMlmProfileCompanyIdentity(verifiedProfile, normalizedCompany);
          if (requestVersion !== selectionRequestVersionRef.current) throw new Error("Session changed.");
          saveMlmProfileToStorage(repaired);
          clearPendingCompanySelection(user.uid);
          selectionRequestVersionRef.current += 1;
          return commitSelectedCompany(
            normalizedCompany,
            "profile-company-repaired",
          );
        }

        saveMlmProfileToStorage(verifiedProfile);
        clearPendingCompanySelection(user.uid);

        const error = new Error(
          "Company cannot be changed after MLM Profile creation.",
        );
        error.code = COMPANY_SELECTION_LOCKED_CODE;
        throw error;
      }

      const previousCompanyId = selectedCompanyIdRef.current;
      if (previousCompanyId && previousCompanyId !== normalizedCompany.id) {
        // Discard company-specific drafts before switching an unfinished
        // profile to another company.
        clearCompanyScopedStorage();
      }

      // Persist only the verified ID. On restart the current document is read again.
      savePendingCompanySelection(user.uid, normalizedCompany.id);
      selectionRequestVersionRef.current += 1;
      return commitSelectedCompany(normalizedCompany, "company-selected");
    },
    [account, commitSelectedCompany, companyUnavailable, demoAllowed, denyCompany, identity?.mobileNo, user],
  );

  const clearCompanySelection = useCallback(async () => {
    if (!user?.uid) throw new Error("Authenticated user is required.");
    clearPendingCompanySelection(user.uid);
    selectionRequestVersionRef.current += 1;
    commitSelectedCompany(null, "company-selection-cleared");
  }, [commitSelectedCompany, user]);

  const deleteProfileAndCompanySelection = useCallback(
    async (profileId) => {
      if (!user?.uid) throw new Error("Authenticated user is required.");
      if (!profileId) throw new Error("MLM profile is required.");

      await deleteDoc(doc(db, COLLECTIONS.MLMPROFILES, profileId));

      // Keep the authenticated Firebase session, but remove every draft/cache
      // tied to the deleted company before Select Company can render.
      clearPendingCompanySelection(user.uid);
      selectionRequestVersionRef.current += 1;
      invalidateVerifiedMlmProfileCache();
      clearCompanyScopedStorage();
      commitSelectedCompany(null, "mlm-profile-deleted");
      // If a company refresh was still in flight, invalidating its request means
      // its finally block can no longer clear this flag. Release the route guard
      // here so Select Company never remains on a blank loading screen.
      setLoading(false);
    },
    [commitSelectedCompany, user],
  );

  const switching = activeAccount.current !== account;
  const value = useMemo(
    () => ({
      demoAllowed,
      companyUnavailable: !switching && companyUnavailable,
      selectedCompany: switching || companyUnavailable || (!demoAllowed && isDemoCompany(selectedCompany))
        ? null : selectedCompany,
      loading: authLoading || loading || switching,
      selectCompany,
      clearCompanySelection,
      deleteProfileAndCompanySelection,
      refreshCompany: loadSelection,
    }),
    [
      authLoading,
      switching,
      demoAllowed,
      companyUnavailable,
      clearCompanySelection,
      deleteProfileAndCompanySelection,
      loadSelection,
      loading,
      selectCompany,
      selectedCompany,
    ],
  );

  return (
    <SelectedCompanyContext.Provider value={value}>
      {children}
    </SelectedCompanyContext.Provider>
  );
}

export function useSelectedCompany() {
  return useContext(SelectedCompanyContext);
}
