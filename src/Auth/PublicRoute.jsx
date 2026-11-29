import { useLocation } from "react-router";
import { membershipDestination } from "../services/membershipMode.mjs";
import { Navigate } from "react-router";
import { useAuth } from "./AuthContext";
import { isAuthFlowPending } from "../utils/authStorage";

export default function PublicRoute({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return null;
  return user && !isAuthFlowPending()
    ? <Navigate to={location.pathname === "/login" ? membershipDestination(location.search) : "/"} replace />
    : children;
}
