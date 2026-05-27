/**
 * Generic shared UI component for loading state.
 * Renders a spinning indicator with an optional label.
 * Used across pages and widgets while async data is in-flight.
 */
export function LoadingState({ label = 'Loading...' }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-20 text-zinc-400">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-zinc-600 border-t-blue-500" />
      <span className="text-sm font-medium tracking-wide">{label}</span>
    </div>
  );
}
