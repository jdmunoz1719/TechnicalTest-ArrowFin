/**
 * Concrete implementation of IAuthRepository using native fetch.
 * POST /auth/login. Extracts error message from response body on failure.
 * Exports a singleton authRepository used by useLogin.
 */
import type { IAuthRepository } from '../domain/auth.repository.port';
import type { LoginPayload, LoginResponse } from '../domain/auth.entity';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

export class HttpAuthRepository implements IAuthRepository {
  async login(payload: LoginPayload): Promise<LoginResponse> {
    const res = await fetch(`${API_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(body?.message ?? 'Login failed');
    }

    return res.json();
  }
}

export const authRepository: IAuthRepository = new HttpAuthRepository();
