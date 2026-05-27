/**
 * TanStack Query `useMutation` hook that wraps the full login flow.
 *
 * Responsibilities:
 * - Calls `authRepository.login` with the submitted form values (HTTP POST).
 * - On success: decodes the returned JWT to extract trader/account claims,
 *   persists the session to sessionStorage via `sessionService`, then
 *   navigates the user to the dashboard.
 * - Error state (network failures, bad credentials, etc.) is owned entirely
 *   by the mutation object — no manual `useState` is needed in the component.
 *
 * `authRepository` is a module-level singleton; swapping it for a test double
 * requires mocking the import, not passing a parameter.
 */
'use client';

import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { authRepository } from '@/features/auth/infrastructure/http-auth.repository';
import { sessionService } from '@/shared/infrastructure/local-session.service';
import type { LoginFormValues } from '../schemas/login.schema';

export function useLogin() {
  const router = useRouter();

  return useMutation({
    /** Send credentials to the auth endpoint and receive an access token. */
    mutationFn: (values: LoginFormValues) =>
      authRepository.login({ traderId: values.traderId, accountId: values.accountId }),

    onSuccess: ({ accessToken }) => {
      /** Decode JWT payload to read the `sub` (traderId) and `aid` (accountId) claims. */
      const claims = sessionService.decodeJwtClaims(accessToken);
      if (!claims) throw new Error('Invalid token received');

      /** Persist the token and decoded identity so subsequent requests can attach auth headers. */
      sessionService.save({
        accessToken,
        traderId: claims.sub,
        accountId: claims.aid,
      });

      /** Navigate to the dashboard now that the session is established. */
      router.push('/dashboard');
    },
  });
}
