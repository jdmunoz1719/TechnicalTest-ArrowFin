/**
 * Concrete implementation of ISnapshotRepository using native fetch.
 * Throws AuthError on 401 — caught by QueryCache.onError which redirects to login.
 * Throws Error on 403 (IDOR: account not accessible).
 * Exports a singleton snapshotRepository for use throughout the app.
 */
import { AuthError } from '@/shared/domain/errors';
import type { TraderSnapshot } from '../domain/snapshot.entity';
import type { ISnapshotRepository } from '../domain/snapshot.repository.port';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

export class HttpSnapshotRepository implements ISnapshotRepository {
  async fetchSnapshot(accountId: string, token: string, date?: string): Promise<TraderSnapshot> {
    const url = new URL(`${API_URL}/snapshot/${accountId}`);
    if (date) url.searchParams.set('date', date);

    const res = await fetch(url.toString(), {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      cache: 'no-store',
    });

    if (res.status === 401) throw new AuthError();
    if (res.status === 403) throw new Error('Account not accessible.');
    if (!res.ok) throw new Error('Failed to fetch snapshot.');

    return res.json();
  }
}

export const snapshotRepository: ISnapshotRepository = new HttpSnapshotRepository();
