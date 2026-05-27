/**
 * Displays risk score 0-100 with mandatory color coding:
 *   >75  → red + pulse animation  (P0 visual requirement)
 *   >40  → yellow
 *   ≤40  → green
 * Score formula: min(100, Σ|notional| / accountBalance × 100).
 */

interface RiskIndicatorProps {
  score: number;
}

/**
 * Maps a risk score to its display label, text color, background style, and progress bar color.
 */
function getRiskLevel(score: number): { label: string; color: string; bg: string; bar: string } {
  if (score > 75) return {
    label: 'HIGH RISK',
    color: 'text-red-400',
    bg: 'bg-red-500/10 border border-red-500/40 ring-2 ring-red-500/20',
    bar: 'bg-red-500',
  };
  if (score > 40) return {
    label: 'MEDIUM',
    color: 'text-yellow-400',
    bg: 'bg-yellow-500/10 border border-yellow-500/20',
    bar: 'bg-yellow-400',
  };
  return {
    label: 'LOW',
    color: 'text-emerald-400',
    bg: 'bg-emerald-500/10 border border-emerald-500/20',
    bar: 'bg-emerald-500',
  };
}

export function RiskIndicator({ score }: RiskIndicatorProps) {
  const risk = getRiskLevel(score);

  return (
    <div className={`rounded-lg p-4 ${risk.bg} ${score > 75 ? 'animate-pulse-subtle' : ''}`}>
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs font-semibold tracking-widest text-zinc-400 uppercase">Risk Score</span>
        <span className={`text-xs font-bold tracking-widest uppercase ${risk.color}`}>
          {risk.label}
        </span>
      </div>

      <div className="flex items-end gap-3">
        <span className={`text-4xl font-bold tabular-nums ${risk.color}`}>
          {score}
        </span>
        <span className="text-zinc-600 text-sm mb-1">/ 100</span>
      </div>

      <div className="mt-3 h-1.5 w-full rounded-full bg-zinc-800">
        <div
          className={`h-1.5 rounded-full transition-all duration-700 ${risk.bar}`}
          style={{ width: `${score}%` }}
        />
      </div>

      {score > 75 && (
        <p className="mt-3 text-xs font-medium text-red-400">
          ⚠ Position notional exceeds 75% of account balance
        </p>
      )}
    </div>
  );
}
