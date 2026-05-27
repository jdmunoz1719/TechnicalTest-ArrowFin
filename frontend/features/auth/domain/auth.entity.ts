/**
 * Value objects for the auth feature.
 * LoginPayload is the form data sent to the server.
 * LoginResponse is what the server returns on successful login.
 */
export interface LoginPayload {
  traderId: string;
  accountId: string;
}

export interface LoginResponse {
  accessToken: string;
}
