/**
 * Canonical domain entities for the snapshot feature.
 * All snapshot-related types live here — hooks, components and infrastructure
 * import from this file, never from scattered locations.
 */

/** Represents a single open position for an instrument. */
export interface Position {
  instrumentSymbol: string;
  description: string;
  netQty: number;
  avgPrice: number;
  currentMarketPrice: number;
  unrealizedPnl: number;
  /** Total notional value: |netQty| × avgPrice × pointValue */
  notional: number;
}

/** Daily P&L breakdown. All values in USD. */
export interface Pnl {
  realized: number;
  unrealized: number;
  totalCommissions: number;
  /** realized + unrealized - totalCommissions */
  net: number;
}

/** Aggregate root: full daily snapshot for a trader account. */
export interface TraderSnapshot {
  traderId: string;
  accountId: string;
  /** ISO date string: YYYY-MM-DD */
  tradeDate: string;
  accountBalance: number;
  positions: Position[];
  pnl: Pnl;
  /** Clamped 0–100. Formula: min(100, Σ|notional| / accountBalance × 100) */
  riskScore: number;
}

/** Fill event received over WebSocket when a new trade executes. */
export interface FillEvent {
  id: string;
  instrumentSymbol: string;
  side: 'BUY' | 'SELL';
  quantity: number;
  price: number;
}

/** Payload of the snapshot:update WebSocket event. */
export interface SnapshotUpdatePayload {
  fill: FillEvent;
  snapshot: Pick<TraderSnapshot, 'positions' | 'pnl' | 'riskScore' | 'accountBalance'>;
}
