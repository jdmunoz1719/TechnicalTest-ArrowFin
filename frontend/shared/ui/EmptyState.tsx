/**
 * Generic shared UI component for empty state.
 * Shown in PositionsTable when the account has no open positions for the day.
 */
export function EmptyState() {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-20 text-zinc-500">
      <svg className="h-10 w-10 text-zinc-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
          d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
      </svg>
      <p className="text-sm font-medium">No open positions today</p>
      <p className="text-xs text-zinc-600">Positions will appear when fills are executed</p>
    </div>
  );
}
