'use client';

/**
 * Configures TanStack QueryClient with global 401 handling.
 * QueryCache.onError intercepts any AuthError thrown by repositories and redirects to /login.
 * retry: false for AuthError prevents retry loops on expired tokens.
 * refetchOnWindowFocus disabled (trading data should not re-fetch on tab switch).
 */
import { QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { AuthError } from '@/shared/domain/errors';
import { sessionService } from '@/shared/infrastructure/local-session.service';

export function QueryProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();

  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            retry: (failureCount, error) => {
              if (error instanceof AuthError) return false;
              return failureCount < 1;
            },
            refetchOnWindowFocus: false,
          },
        },
        queryCache: new QueryCache({
          onError: (error) => {
            if (error instanceof AuthError) {
              sessionService.clear();
              router.replace('/login');
            }
          },
        }),
      }),
  );

  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
