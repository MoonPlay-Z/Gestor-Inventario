import { createIsomorphicFn } from '@tanstack/react-start';
import { parseSessionCookie, SESSION_COOKIE, type Session } from './auth-store';

/**
 * Sesión disponible durante SSR. En el cliente devuelve null porque el store
 * ya se hidrató desde localStorage; en el servidor lee la cookie de sesión.
 */
export const readSessionCookie = createIsomorphicFn()
  .client((): Session | null => null)
  .server(async (): Promise<Session | null> => {
    try {
      const { getCookie } = await import('@tanstack/react-start/server');
      return parseSessionCookie(getCookie(SESSION_COOKIE));
    } catch {
      return null;
    }
  });
