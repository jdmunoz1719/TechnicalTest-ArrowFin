'use client';

/**
 * Dashboard page.
 * Reads session from sessionStorage on mount.
 * If no session exists → redirect to /login.
 * Passes token and accountId to SnapshotWidget.
 * handleLogout clears session and redirects.
 */
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { SnapshotWidget } from '@/features/snapshot/components/SnapshotWidget';
import { sessionService } from '@/shared/infrastructure/local-session.service';
import type { AuthSession } from '@/shared/domain/session.entity';
import { LoadingState } from '@/shared/ui/LoadingState';

export default function DashboardPage() {
  const router = useRouter();
  const [session, setSession] = useState<AuthSession | null>(null);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    const s = sessionService.get();
    if (!s) {
      router.replace('/login');
    } else {
      setSession(s);
    }
    setChecked(true);
  }, [router]);

  function handleLogout() {
    sessionService.clear();
    router.replace('/login');
  }

  if (!checked) return <LoadingState />;
  if (!session) return null;

  return (
    <SnapshotWidget
      accountId={session.accountId}
      token={session.accessToken}
      onLogout={handleLogout}
    />
  );
}
