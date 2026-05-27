/**
 * Port for session management.
 * decodeJwtClaims decodes Base64 JWT payload client-side
 * (no signature verification — that is the server's responsibility).
 */
import type { AuthSession } from '../session.entity';

export interface ISessionService {
  /** Persists the authenticated session for the current browser tab. */
  save(session: AuthSession): void;
  /** Retrieves the current session, or null if none exists. */
  get(): AuthSession | null;
  /** Removes the session (called on logout or auth error). */
  clear(): void;
  /**
   * Decodes the JWT payload segment (Base64) and extracts known claims.
   * Does NOT verify the signature — trust the server for that.
   */
  decodeJwtClaims(token: string): { sub: string; aid: string } | null;
}
