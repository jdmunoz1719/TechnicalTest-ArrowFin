/**
 * TanStack Query hook that fetches and caches the trader's daily snapshot.
 *
 * - `repository` defaults to the HTTP singleton but can be replaced for testing
 *   (dependency injection via parameter).
 * - `applySocketUpdate` writes incoming WebSocket payloads directly into the
 *   React Query cache, achieving an optimistic update without an HTTP refetch.
 *   This keeps the UI in sync with real-time trade events at zero extra network cost.
 */
'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { TraderSnapshot, SnapshotUpdatePayload } from '@/features/snapshot/domain/snapshot.entity';
import type { ISnapshotRepository } from '@/features/snapshot/domain/snapshot.repository.port';
import { snapshotRepository } from '@/features/snapshot/infrastructure/http-snapshot.repository';

export function useSnapshot(
  accountId: string,
  token: string,
  /** Allows tests to substitute a mock repository without touching module-level singletons. */
  repository: ISnapshotRepository = snapshotRepository,
) {
  const queryClient = useQueryClient();

  const query = useQuery<TraderSnapshot, Error>({
    queryKey: ['snapshot', accountId],
    queryFn: () => repository.fetchSnapshot(accountId, token),
    enabled: !!accountId && !!token,
    /**
     * 30 s staleTime: snapshot data changes continuously via WebSocket, so a
     * background HTTP refetch every few seconds would be redundant and wasteful.
     * Socket updates keep the cache fresh; HTTP is only the initial fetch.
     */
    staleTime: 30_000,
    refetchOnWindowFocus: false,
  });

  /**
   * Merges a real-time WebSocket payload into the cached snapshot.
   * Spread-replaces only the mutable fields (positions, pnl, riskScore,
   * accountBalance) while preserving any static metadata already in the cache.
   */
  function applySocketUpdate(payload: SnapshotUpdatePayload) {
    queryClient.setQueryData<TraderSnapshot>(['snapshot', accountId], (prev) => {
      /** Guard: if the cache is empty (initial load not yet complete), do nothing. */
      if (!prev) return prev;
      return {
        ...prev,
        positions: payload.snapshot.positions,
        pnl: payload.snapshot.pnl,
        riskScore: payload.snapshot.riskScore,
        accountBalance: payload.snapshot.accountBalance,
      };
    });
  }

  return { ...query, applySocketUpdate };
}
