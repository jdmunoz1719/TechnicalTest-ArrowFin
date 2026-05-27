'use client';

/**
 * WebSocket status indicator.
 * Four states:
 *   connected    → green pulse "LIVE"
 *   connecting   → yellow pulse "CONNECTING"
 *   disconnected → gray "OFFLINE"
 *   error        → red "WS ERROR"
 * Imports SocketStatus type from the domain port to stay in sync with useTradeSocket.
 */
import type { SocketStatus } from '@/features/snapshot/domain/socket.service.port';

interface LiveBadgeProps {
  status: SocketStatus;
}

const STATUS_CONFIG: Record<SocketStatus, { dot: string; label: string; text: string }> = {
  connected:    { dot: 'bg-emerald-500 animate-pulse', label: 'LIVE',         text: 'text-emerald-400' },
  connecting:   { dot: 'bg-yellow-500 animate-pulse',  label: 'CONNECTING',   text: 'text-yellow-400'  },
  disconnected: { dot: 'bg-zinc-500',                  label: 'OFFLINE',      text: 'text-zinc-500'    },
  error:        { dot: 'bg-red-500',                   label: 'WS ERROR',     text: 'text-red-400'     },
};

export function LiveBadge({ status }: LiveBadgeProps) {
  const cfg = STATUS_CONFIG[status];
  return (
    <div className="flex items-center gap-1.5">
      <div className={`h-2 w-2 rounded-full ${cfg.dot}`} />
      <span className={`text-xs font-bold tracking-widest ${cfg.text}`}>{cfg.label}</span>
    </div>
  );
}
