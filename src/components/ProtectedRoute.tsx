
import { ReactNode, useEffect, useState } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { FullPageLoader } from "@/components/design";

interface ProtectedRouteProps {
  children: ReactNode;
  requireAdmin?: boolean;
}

export function ProtectedRoute({ children, requireAdmin = false }: ProtectedRouteProps) {
  const { user, loading, isAuthenticated } = useAuth();
  const [isChecking, setIsChecking] = useState(true);
  const location = useLocation();

  useEffect(() => {
    if (!loading) {
      setIsChecking(false);
    }
  }, [loading]);

  // Afficher un indicateur de chargement pendant la vérification
  if (isChecking || loading) {
    return <FullPageLoader label="Vérification de votre session…" />;
  }

  if (!isAuthenticated) {
    // Pour les routes admin, rediriger vers /admin-login
    if (location.pathname.startsWith('/admin')) {
      return <Navigate to="/admin-login" state={{ from: location }} replace />;
    }
    // Espace familles : session absente ou expirée (déconnexion, application
    // restée ouverte longtemps…) → retour direct à la page d'accueil
    return <Navigate to="/" replace />;
  }

  // Si l'utilisateur est authentifié, permettre l'accès
  return <>{children}</>;
}
