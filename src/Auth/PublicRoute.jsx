import PageLoading from "../components/PageLoading";
import { useEffect, useState } from "react";
import { Navigate, useLocation } from "react-router";
import { membershipDestination } from "../services/membershipMode.mjs";
import { useAuth } from "./AuthContext";
import { isAuthFlowPending } from "../utils/authStorage";
import {
  finishDeletedAccountExit,
  getDeletedAccountExit,
} from "../services/accountDeletion";
import { useAppLanguage } from "../i18n/AppLanguageContext";

function DeletedAccountProgress({ retry }) {
  const { t } = useAppLanguage();
  return (
    <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-4 bg-background px-6 text-center text-foreground">
      {retry ? (
        <>
          <p role="alert">Account deleted. Please finish signing out.</p>
          <button type="button" className="rounded-xl bg-[#236fdf] px-6 py-3 font-semibold text-white"
            onClick={retry}>Retry sign-out</button>
        </>
      ) : (
        <>
          <span aria-hidden="true" className="size-8 animate-spin rounded-full border-[3px] border-blue-200 border-t-blue-600" />
          <p role="status">{t("Account deleted. Opening sign up…")}</p>
        </>
      )}
    </div>
  );
}

export default function PublicRoute({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  // Keep the signup form unmounted until Firebase reports a signed-out
  // session. Ordinary signup, login and membership redirects stay unchanged.
  const [exit, setExit] = useState(() => location.pathname === "/signup" ? getDeletedAccountExit() : null);
  const [phase, setPhase] = useState("finishing");

  useEffect(() => {
    if (!exit || phase !== "finishing") return;
    let active = true;
    finishDeletedAccountExit(exit).then(
      () => { if (active) setPhase("done"); },
      () => { if (active) setPhase("retry"); },
    );
    return () => { active = false; };
  }, [exit, phase]);

  useEffect(() => {
    if (exit && phase === "done" && user?.uid !== exit.uid) setExit(null);
  }, [exit, phase, user]);

  if (loading) return <PageLoading />;
  if (exit) {
    return <DeletedAccountProgress retry={phase === "retry" ? () => setPhase("finishing") : null} />;
  }
  return user && !isAuthFlowPending()
    ? <Navigate to={location.pathname === "/login" ? membershipDestination(location.search) : "/"} replace />
    : children;
}
