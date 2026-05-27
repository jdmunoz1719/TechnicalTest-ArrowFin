'use client';

/**
 * Ephemeral 4-second toast notification shown when a fill arrives via WebSocket.
 * Slide-up animation on entry. Shows BUY/SELL badge, instrument, quantity × price.
 * Auto-dismisses after 4 s; a new fill resets the timer.
 */
import { useEffect, useState } from 'react';
import type { FillEvent } from '@/features/snapshot/domain/snapshot.entity';

interface FillToastProps {
  fill: FillEvent | null;
}

export function FillToast({ fill }: FillToastProps) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!fill) return;
    setVisible(true);
    const t = setTimeout(() => setVisible(false), 4000);
    return () => clearTimeout(t);
  }, [fill]);

  if (!fill || !visible) return null;

  const isBuy = fill.side === 'BUY';

  return (
    <div className="fixed bottom-6 right-6 z-50 animate-slide-up">
      <div className="flex items-center gap-3 rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-3 shadow-xl">
        <div
          className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold ${
            isBuy ? 'bg-emerald-500/20 text-emerald-400' : 'bg-red-500/20 text-red-400'
          }`}
        >
          {isBuy ? 'B' : 'S'}
        </div>
        <div>
          <div className="text-sm font-semibold text-zinc-100">
            Fill: {fill.side} {fill.quantity} {fill.instrumentSymbol}
          </div>
          <div className="text-xs text-zinc-400">@ {fill.price.toLocaleString()}</div>
        </div>
      </div>
    </div>
  );
}
