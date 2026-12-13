import PageLoading from "../components/PageLoading";
import { useLocation } from "react-router";
import { membershipLoginPath } from "../services/membershipMode.mjs";
import { Navigate } from "react-router";
import { useAuth } from "./AuthContext";

export default function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <PageLoading />;
  return user ? children : <Navigate to={membershipLoginPath(location.pathname, location.search)} replace />;
}
