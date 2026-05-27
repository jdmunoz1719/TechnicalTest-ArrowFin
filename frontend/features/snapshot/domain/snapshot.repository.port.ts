/**
 * Port (interface) that defines what the application layer needs from any snapshot data source.
 * Concrete implementation (HttpSnapshotRepository) lives in infrastructure/.
 * Dependency Inversion: useSnapshot depends on this abstraction, not on fetch directly.
 */
import type { TraderSnapshot } from './snapshot.entity';

export interface ISnapshotRepository {
  /**
   * Fetches the trading snapshot for the given account.
   * @param accountId - Account to fetch the snapshot for.
   * @param token - Bearer token for authorization.
   * @param date - Optional ISO date string; defaults to today on the server.
   */
  fetchSnapshot(accountId: string, token: string, date?: string): Promise<TraderSnapshot>;
}
