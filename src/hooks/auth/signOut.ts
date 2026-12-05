
import { forceSignOut } from "@/lib/forceLocalSignOut";
import { Session, User } from "@supabase/supabase-js";
import { AuthStatus } from "./types";

export const createSignOut = (
  safeSetState: <T>(setter: React.Dispatch<React.SetStateAction<T>>, value: T) => void,
  setters: {
    setUser: React.Dispatch<React.SetStateAction<User | null>>;
    setSession: React.Dispatch<React.SetStateAction<Session | null>>;
    setStatus: React.Dispatch<React.SetStateAction<AuthStatus>>;
  },
  session: Session | null
) => {
  return async () => {
    safeSetState(setters.setStatus, 'loading');
    await forceSignOut();
    safeSetState(setters.setUser, null);
    safeSetState(setters.setSession, null);
    safeSetState(setters.setStatus, 'unauthenticated');
    // Toujours vers la page d'accueil, sans pouvoir revenir en arrière sur une page privée
    window.location.replace('/');
  };
};
