/**
 * Represents the authenticated session stored in sessionStorage.
 * Shared across features — created by auth on login, read by snapshot and dashboard.
 */
export interface AuthSession {
  accessToken: string;
  traderId: string;
  accountId: string;
}
