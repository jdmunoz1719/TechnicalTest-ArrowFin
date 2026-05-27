/**
 * Day P&L breakdown card.
 * Shows realized, unrealized, commissions, net P&L (highlighted), and account balance.
 * Positive values are rendered green, negative values red.
 */
import type { Pnl } from '@/features/snapshot/domain/snapshot.entity';

interface PnlCardProps {
  pnl: Pnl;
  accountBalance: number;
}

function fmt(n: number): string {
  const abs = Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${n < 0 ? '-' : ''}$${abs}`;
}

function PnlRow({ label, value, highlight = false }: { label: string; value: number; highlight?: boolean }) {
  const color = value > 0 ? 'text-emerald-400' : value < 0 ? 'text-red-400' : 'text-zinc-400';
  return (
    <div className={`flex items-center justify-between py-2 ${highlight ? 'border-t border-zinc-700 mt-1 pt-3' : ''}`}>
      <span className={`text-xs font-medium ${highlight ? 'text-zinc-200' : 'text-zinc-500'}`}>{label}</span>
      <span className={`text-sm font-semibold tabular-nums ${highlight ? color + ' text-base' : color}`}>
        {fmt(value)}
      </span>
    </div>
  );
}

export function PnlCard({ pnl, accountBalance }: PnlCardProps) {
  return (
    <div className="rounded-lg bg-zinc-900 border border-zinc-800 p-4">
      <h3 className="text-xs font-semibold tracking-widest text-zinc-400 uppercase mb-3">
        Day P&amp;L
      </h3>
      <PnlRow label="Realized" value={pnl.realized} />
      <PnlRow label="Unrealized" value={pnl.unrealized} />
      <PnlRow label="Commissions" value={-pnl.totalCommissions} />
      <PnlRow label="Net P&L" value={pnl.net} highlight />

      <div className="mt-4 pt-3 border-t border-zinc-800 flex items-center justify-between">
        <span className="text-xs text-zinc-500">Account Balance</span>
        <span className="text-sm font-semibold tabular-nums text-zinc-200">
          {fmt(accountBalance)}
        </span>
      </div>
    </div>
  );
}
