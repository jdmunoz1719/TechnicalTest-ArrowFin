/**
 * Port for authentication operations.
 * Defines the login contract. Concrete implementation lives in infrastructure/.
 * Dependency Inversion: useLogin depends on this abstraction, not on fetch directly.
 */
import type { LoginPayload, LoginResponse } from './auth.entity';

export interface IAuthRepository {
  login(payload: LoginPayload): Promise<LoginResponse>;
}
