/**
 * Concrete implementation of ISessionService using sessionStorage.
 * Session is cleared automatically when the tab is closed (sessionStorage behavior).
 * decodeJwtClaims performs Base64 decode only — no signature verification.
 */
import type { AuthSession } from '../domain/session.entity';
import type { ISessionService } from '../domain/ports/session.service.port';

const SESSION_KEY = 'arrowfin_session';

export class LocalSessionService implements ISessionService {
  save(session: AuthSession): void {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
  }

  get(): AuthSession | null {
    if (typeof window === 'undefined') return null;
    try {
      const raw = sessionStorage.getItem(SESSION_KEY);
      return raw ? (JSON.parse(raw) as AuthSession) : null;
    } catch {
      return null;
    }
  }

  clear(): void {
    sessionStorage.removeItem(SESSION_KEY);
  }

  decodeJwtClaims(token: string): { sub: string; aid: string } | null {
    try {
      const payload = token.split('.')[1];
      const decoded = JSON.parse(atob(payload));
      return { sub: decoded.sub, aid: decoded.aid };
    } catch {
      return null;
    }
  }
}

export const sessionService: ISessionService = new LocalSessionService();
