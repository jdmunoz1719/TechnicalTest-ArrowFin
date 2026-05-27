// ─── Value Objects ────────────────────────────────────────────────────────────

export interface Position {
  instrumentSymbol: string;
  description: string;
  netQty: number;
  avgPrice: number;
  /** Mocked current market price for unrealized P&L calculation */
  currentMarketPrice: number;
  unrealizedPnl: number;
  notional: number;
}

export interface DailyPnl {
  realized: number;
  unrealized: number;
  totalCommissions: number;
  net: number;
}

// ─── Aggregate Root ───────────────────────────────────────────────────────────

export class TraderSnapshot {
  readonly traderId: string;
  readonly brokerId: string;
  readonly accountId: string;
  readonly tradeDate: string;
  readonly accountBalance: number;
  readonly positions: Position[];
  readonly pnl: DailyPnl;
  readonly riskScore: number;

  constructor(params: {
    traderId: string;
    brokerId: string;
    accountId: string;
    tradeDate: string;
    accountBalance: any;
    positions: Position[];
    pnl: DailyPnl;
  }) {
    this.traderId = params.traderId;
    this.brokerId = params.brokerId;
    this.accountId = params.accountId;
    this.tradeDate = params.tradeDate;
    this.accountBalance = Number(params.accountBalance);
    this.positions = params.positions;
    this.pnl = params.pnl;
    this.riskScore = this.computeRiskScore(
      params.positions,
      Number(params.accountBalance),
    );
  }

  /**
   * Risk indicator: min(100, |positions_notional| / account_balance * 100)
   * Represents how much of the account balance is at risk via open positions.
   */
  private computeRiskScore(positions: Position[], balance: number): number {
    if (balance <= 0) return 100;
    const totalNotional = positions.reduce(
      (sum, p) => sum + Math.abs(p.notional),
      0,
    );
    return Math.min(100, Math.round((totalNotional / balance) * 100));
  }
}

// ─── Fill record (raw input for calculations) ─────────────────────────────────

export interface FillRecord {
  id: string;
  instrumentSymbol: string;
  instrumentDescription: string;
  pointValueUsd: number;
  side: 'BUY' | 'SELL';
  quantity: number;
  price: number;
  commissionUsd: number;
}
