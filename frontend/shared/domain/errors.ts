/**
 * Typed domain error for authentication failures.
 * Thrown by infrastructure repositories when the server returns 401.
 * Using a typed class enables instanceof checks in QueryCache.onError
 * and useEffect without string matching.
 */
export class AuthError extends Error {
  constructor(message = 'Session expired. Please log in again.') {
    super(message);
    this.name = 'AuthError';
  }
}
