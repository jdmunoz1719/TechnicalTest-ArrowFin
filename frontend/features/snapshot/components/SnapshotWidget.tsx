'use client';

/**
 * Main dashboard container.
 * Orchestrates useSnapshot (HTTP data) and useTradeSocket (WebSocket).
 * Detects AuthError in query result → clears session → redirects to /login.
 * onAuthError handles the WebSocket path to the same redirect.
 */
import { useCallback, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useSnapshot } from '../hooks/useSnapshot';
import { useTradeSocket } from '../hooks/useTradeSocket';
import { AuthError } from '@/shared/domain/errors';
import type { SnapshotUpdatePayload } from '@/features/snapshot/domain/snapshot.entity';
import { sessionService } from '@/shared/infrastructure/local-session.service';
import { ErrorState } from '@/shared/ui/ErrorState';
import { LoadingState } from '@/shared/ui/LoadingState';
import { FillToast } from './FillToast';
import { LiveBadge } from './LiveBadge';
import { PnlCard } from './PnlCard';
import { PositionsTable } from './PositionsTable';
import { RiskIndicator } from './RiskIndicator';

interface SnapshotWidgetProps {
  accountId: string;
  token: string;
  onLogout: () => void;
}

export function SnapshotWidget({ accountId, token, onLogout }: SnapshotWidgetProps) {
  const router = useRouter();

  const { data, isLoading, isError, error, refetch, applySocketUpdate } = useSnapshot(
    accountId,
    token,
  );

  useEffect(() => {
    if (isError && error instanceof AuthError) {
      sessionService.clear();
      router.replace('/login');
    }
  }, [isError, error, router]);

  const handleSocketUpdate = useCallback(
    (payload: SnapshotUpdatePayload) => applySocketUpdate(payload),
    [applySocketUpdate],
  );

  const handleAuthError = useCallback(() => {
    sessionService.clear();
    router.replace('/login');
  }, [router]);

  const { status: wsStatus, lastFill } = useTradeSocket({
    token,
    onSnapshotUpdate: handleSocketUpdate,
    onAuthError: handleAuthError,
  });

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      <header className="border-b border-zinc-800 bg-zinc-900/80 backdrop-blur-sm sticky top-0 z-10">
        <div className="mx-auto max-w-6xl px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="text-sm font-bold tracking-widest text-zinc-100 uppercase">
              ArrowFin
            </span>
            <span className="text-zinc-700">|</span>
            <span className="text-xs text-zinc-500 font-mono">{accountId}</span>
          </div>

          <div className="flex items-center gap-4">
            <LiveBadge status={wsStatus} />
            <button
              onClick={onLogout}
              className="text-xs text-zinc-500 hover:text-zinc-300 transition-colors"
            >
              Logout
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6">
        <div className="mb-6">
          <h1 className="text-xl font-bold text-zinc-100">Daily Snapshot</h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            {data?.tradeDate ?? new Date().toISOString().split('T')[0]}
          </p>
        </div>

        {isLoading && <LoadingState label="Fetching snapshot..." />}

        {isError && !(error instanceof AuthError) && (
          <ErrorState
            message={error?.message ?? 'Failed to load snapshot'}
            onRetry={() => refetch()}
          />
        )}

        {data && !isLoading && (
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <RiskIndicator score={data.riskScore} />
              <PnlCard pnl={data.pnl} accountBalance={data.accountBalance} />
            </div>
            <PositionsTable positions={data.positions} />
          </div>
        )}
      </main>

      <FillToast fill={lastFill} />
    </div>
  );
}
