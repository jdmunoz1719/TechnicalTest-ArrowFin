/**
 * Open positions table.
 * Columns: L/S badge, instrument + description, net qty, avg price,
 *          market price (mock), unrealized P&L, notional.
 * Returns EmptyState when the positions array is empty.
 */
import type { Position } from '@/features/snapshot/domain/snapshot.entity';
import { EmptyState } from '@/shared/ui/EmptyState';

interface PositionsTableProps {
  positions: Position[];
}

function fmt(n: number, decimals = 2): string {
  return n.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

function pnlColor(n: number): string {
  return n > 0 ? 'text-emerald-400' : n < 0 ? 'text-red-400' : 'text-zinc-400';
}

export function PositionsTable({ positions }: PositionsTableProps) {
  if (positions.length === 0) return <EmptyState />;

  return (
    <div className="rounded-lg bg-zinc-900 border border-zinc-800 overflow-hidden">
      <div className="px-4 py-3 border-b border-zinc-800">
        <h3 className="text-xs font-semibold tracking-widest text-zinc-400 uppercase">
          Open Positions
        </h3>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-zinc-800">
              {['Instrument', 'Qty', 'Avg Price', 'Market', 'Unrealized P&L', 'Notional'].map((h) => (
                <th
                  key={h}
                  className="px-4 py-2.5 text-left text-xs font-medium text-zinc-500 tracking-wide"
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {positions.map((p) => {
              const isLong = p.netQty > 0;
              return (
                <tr
                  key={p.instrumentSymbol}
                  className="border-b border-zinc-800/50 hover:bg-zinc-800/40 transition-colors"
                >
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-xs font-bold px-1.5 py-0.5 rounded ${
                          isLong
                            ? 'bg-emerald-500/15 text-emerald-400'
                            : 'bg-red-500/15 text-red-400'
                        }`}
                      >
                        {isLong ? 'L' : 'S'}
                      </span>
                      <div>
                        <div className="font-semibold text-zinc-100">{p.instrumentSymbol}</div>
                        <div className="text-xs text-zinc-500">{p.description}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 tabular-nums font-mono text-zinc-200">
                    {p.netQty > 0 ? '+' : ''}{p.netQty}
                  </td>
                  <td className="px-4 py-3 tabular-nums font-mono text-zinc-300">
                    {fmt(p.avgPrice)}
                  </td>
                  <td className="px-4 py-3 tabular-nums font-mono text-zinc-300">
                    {fmt(p.currentMarketPrice)}
                  </td>
                  <td className={`px-4 py-3 tabular-nums font-mono font-medium ${pnlColor(p.unrealizedPnl)}`}>
                    {p.unrealizedPnl >= 0 ? '+' : ''}${fmt(p.unrealizedPnl)}
                  </td>
                  <td className="px-4 py-3 tabular-nums font-mono text-zinc-400">
                    ${fmt(p.notional, 0)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
