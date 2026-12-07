// Fuentes de sesión del usuario autenticado en GestorPOS.
//
// Estado viven en módulo (fuente reactiva para el AuthProvider) y se persisten
// en localStorage (token / refreshToken / user / empresa) — mismo contrato que
// el backend y el frontend legacy usaban.
//
// Importante con SSR (TanStack Start): el snapshot del servidor es neutro y los
// accesos a localStorage solo ocurren en el navegador.

export type Rol = 'SUPER_ADMIN' | 'EMPRESA' | 'CAJA' | 'INVENTARIO' | 'VISOR';

export interface SessionUser {
  id: string;
  username: string;
  nombre: string;
  rol: Rol;
  empresaId: string | null;
  activo?: boolean;
  deletedAt?: string | null;
  subscriptionStatus: string;
  trialEndsAt?: string | null;
  currentPeriodEnd?: string | null;
  planType?: string | null;
  sessionVersion?: number;
}

export interface SessionEmpresa {
  id: string;
  nombre: string;
  rif?: string | null;
  direccion?: string | null;
  telefono?: string | null;
  email?: string | null;
  tasaDolar?: number | string | null;
  monedaSimbolo?: string | null;
  monedaCodigo?: string | null;
  tasaDolarModo?: string | null;
  tasaDolarActualizadaEn?: string | null;
  monedaBase?: string | null;
  monedaExhibicion?: string | null;
}

export interface Session {
  user: SessionUser | null;
  token: string | null;
  empresa: SessionEmpresa | null;
  refreshToken: string | null;
}

const TOKEN_KEY = 'token';
const REFRESH_TOKEN_KEY = 'refreshToken';
const USER_KEY = 'user';
const EMPRESA_KEY = 'empresa';

// La cookie es espejo de localStorage: permite que el guard SSR sepa que hay
// sesión cuando se abre una URL protegida directamente (el servidor no ve
// localStorage). No es httpOnly porque la escribe el navegador al hacer login.
export const SESSION_COOKIE = 'gestorpos_session';
const COOKIE_MAX_AGE = 7 * 24 * 60 * 60;

const EMPTY_SESSION: Session = { user: null, token: null, empresa: null, refreshToken: null };

let state: Session = EMPTY_SESSION;
const listeners = new Set<() => void>();

function emit(): void {
  for (const listener of listeners) listener();
}

function isBrowser(): boolean {
  return typeof window !== 'undefined';
}

function readJSON<T>(key: string, fallback: T): T {
  if (!isBrowser()) return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw || raw === 'undefined' || raw === 'null') return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

// El store vive en memoria: al recargar la página se reconstruye desde
// localStorage antes del primer render del cliente. Sin esto, la sesión se
// perdía en cada recarga y solo sobrevivía la cookie (que el guard SSR lee).
if (isBrowser()) {
  const token = window.localStorage.getItem(TOKEN_KEY);
  const user = readJSON<SessionUser | null>(USER_KEY, null);
  if (token && user) {
    state = {
      token,
      user,
      empresa: readJSON<SessionEmpresa | null>(EMPRESA_KEY, null),
      refreshToken: window.localStorage.getItem(REFRESH_TOKEN_KEY),
    };
  }
}

function writeJSON(key: string, value: unknown): void {
  if (!isBrowser()) return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage no disponible */
  }
}

function removeKey(key: string): void {
  if (!isBrowser()) return;
  try {
    window.localStorage.removeItem(key);
  } catch {
    /* storage no disponible */
  }
}

function persist(): void {
  if (!isBrowser()) return;
  if (state.token) window.localStorage.setItem(TOKEN_KEY, state.token);
  else window.localStorage.removeItem(TOKEN_KEY);
  writeJSON(USER_KEY, state.user);
  writeJSON(EMPRESA_KEY, state.empresa);
  if (state.refreshToken) window.localStorage.setItem(REFRESH_TOKEN_KEY, state.refreshToken);
  else window.localStorage.removeItem(REFRESH_TOKEN_KEY);
  const maxAge = state.token ? COOKIE_MAX_AGE : 0;
  const secure = window.location.protocol === 'https:' ? '; Secure' : '';
  window.document.cookie = `${SESSION_COOKIE}=${encodeURIComponent(JSON.stringify(state))}; Path=/; Max-Age=${maxAge}; SameSite=Lax${secure}`;
}

/** Parsea la cookie de sesión en el servidor (sin acceso a localStorage). */
export function parseSessionCookie(value: string | undefined | null): Session | null {
  if (!value) return null;
  try {
    const parsed = JSON.parse(decodeURIComponent(value)) as Partial<Session> | null;
    if (!parsed || typeof parsed !== 'object' || !parsed.token || !parsed.user) return null;
    return {
      token: typeof parsed.token === 'string' ? parsed.token : null,
      refreshToken: typeof parsed.refreshToken === 'string' ? parsed.refreshToken : null,
      user: parsed.user as SessionUser,
      empresa: (parsed.empresa as SessionEmpresa | null) ?? null,
    };
  } catch {
    return null;
  }
}

/** Fuente reactiva del estado de sesión (sincrónico para guards y queries). */
export function getSession(): Session {
  return state;
}

export function getSessionSnapshot(): Session {
  return state;
}

export function getServerSessionSnapshot(): Session {
  return EMPTY_SESSION;
}

export function setSession(next: Partial<Session>): void {
  state = { ...state, ...next };
  persist();
  emit();
}

export function clearSession(): void {
  state = { user: null, token: null, empresa: null, refreshToken: null };
  if (isBrowser()) {
    window.localStorage.removeItem(TOKEN_KEY);
    window.localStorage.removeItem(USER_KEY);
    window.localStorage.removeItem(EMPRESA_KEY);
    window.localStorage.removeItem(REFRESH_TOKEN_KEY);
    window.document.cookie = `${SESSION_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax`;
  }
  emit();
}

export function setRefreshToken(refreshToken: string | null): void {
  state = { ...state, refreshToken };
  persist();
  emit();
}

export function getRefreshToken(): string | null {
  if (!isBrowser()) return null;
  try {
    return window.localStorage.getItem(REFRESH_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function updateUser(patch: Partial<SessionUser>): void {
  if (!state.user) return;
  setSession({ user: { ...state.user, ...patch } });
}

export function updateEmpresa(patch: Partial<SessionEmpresa>): void {
  if (!state.empresa) return;
  setSession({ empresa: { ...state.empresa, ...patch } });
}

export function subscribeSession(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function isSessionExpired(user: SessionUser | null | undefined): boolean {
  if (!user) return false;
  return user.subscriptionStatus === 'expired_trial' || user.subscriptionStatus === 'canceled';
}
