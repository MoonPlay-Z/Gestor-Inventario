import {
  createContext,
  useContext,
  useEffect,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import {
  clearSession,
  getServerSessionSnapshot,
  getSessionSnapshot,
  isSessionExpired,
  setSession,
  subscribeSession,
  updateUser,
  type Session,
  type SessionEmpresa,
  type SessionUser,
} from './auth-store';
import { refreshAccessToken } from './api';

export interface AuthContextValue {
  user: SessionUser | null;
  token: string | null;
  empresa: SessionEmpresa | null;
  isExpired: boolean;
  loginUser: (
    user: SessionUser,
    token: string,
    empresa: SessionEmpresa | null,
    refreshToken: string | null,
  ) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const session: Session = useSyncExternalStore(
    subscribeSession,
    getSessionSnapshot,
    getServerSessionSnapshot,
  );
  const { user, token, empresa } = session;

  // Refresco proactivo: si el access token (12h) está por vencer o venció y hay
  // un refresh token (7d), renueva al montar la app. Si el refresh falla, el 401
  // de la request original cierra la sesión.
  useEffect(() => {
    if (!token) return;
    try {
      const payload = JSON.parse(atob(token.split('.')[1] || ''));
      const expMs = payload?.exp ? payload.exp * 1000 : null;
      if (expMs && expMs - Date.now() < 5 * 60 * 1000) {
        refreshAccessToken().catch(() => {
          /* el 401-retry de request() va a limpiar la sesión */
        });
      }
    } catch {
      /* token malformado: lo manejará el refresh-on-401 */
    }
  }, [token]);

  useEffect(() => {
    const handleUnauthorized = () => {
      clearSession();
    };
    const handleSubscriptionExpired = () => {
      updateUser({ subscriptionStatus: 'expired_trial' });
    };
    window.addEventListener('auth:unauthorized', handleUnauthorized);
    window.addEventListener('subscription:expired', handleSubscriptionExpired);
    return () => {
      window.removeEventListener('auth:unauthorized', handleUnauthorized);
      window.removeEventListener('subscription:expired', handleSubscriptionExpired);
    };
  }, []);

  const loginUser = (
    userData: SessionUser,
    token: string,
    empresaData: SessionEmpresa | null,
    refreshToken: string | null,
  ) => {
    setSession({
      user: userData,
      token,
      empresa: empresaData,
      refreshToken: refreshToken ?? null,
    });
  };

  const logout = () => {
    setSession({ user: null, token: null, empresa: null, refreshToken: null });
  };

  const value: AuthContextValue = {
    user,
    token,
    empresa,
    isExpired: isSessionExpired(user),
    loginUser,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth debe usarse dentro de un AuthProvider');
  }
  return ctx;
}
