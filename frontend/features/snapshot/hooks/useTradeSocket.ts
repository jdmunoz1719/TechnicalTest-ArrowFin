/**
 * Hook that manages the Socket.IO connection lifecycle for real-time trade events.
 *
 * - Connects on mount (as soon as a valid `token` is available).
 * - Disconnects cleanly on unmount via the `useEffect` cleanup function.
 * - The JWT token is passed through `socket.auth` (not in the URL query string)
 *   to prevent accidental token exposure in server access logs.
 * - `onAuthError` is called when the backend emits an error event indicating the
 *   token is expired or revoked, allowing the parent to redirect to the login page.
 * - `serviceFactory` defaults to constructing a real `SocketIoService` but can be
 *   replaced in tests for dependency injection without module mocking.
 */
'use client';

import { useEffect, useRef, useState } from 'react';
import type { FillEvent, SnapshotUpdatePayload } from '@/features/snapshot/domain/snapshot.entity';
import type { ISocketService, SocketStatus } from '@/features/snapshot/domain/socket.service.port';
import { SocketIoService } from '@/features/snapshot/infrastructure/socket-io.service';

interface UseTradeSocketOptions {
  token: string;
  onSnapshotUpdate: (payload: SnapshotUpdatePayload) => void;
  onAuthError?: () => void;
}

export function useTradeSocket(
  { token, onSnapshotUpdate, onAuthError }: UseTradeSocketOptions,
  serviceFactory: () => ISocketService = () => new SocketIoService(),
) {
  /** Stable reference to the socket service instance — survives re-renders without reconnecting. */
  const serviceRef = useRef<ISocketService | null>(null);
  if (!serviceRef.current) {
    serviceRef.current = serviceFactory();
  }

  const [status, setStatus] = useState<SocketStatus>('connecting');
  const [lastFill, setLastFill] = useState<FillEvent | null>(null);

  useEffect(() => {
    if (!token) return;

    serviceRef.current!.connect('trading', token, {
      onConnected: () => setStatus('connected'),
      onSnapshotUpdate: (payload: SnapshotUpdatePayload) => {
        setLastFill(payload.fill);
        onSnapshotUpdate(payload);
      },
      onDisconnect: () => setStatus('disconnected'),
      onError: () => {
        setStatus('error');
        onAuthError?.();
      },
    });

    /** Disconnect and clean up the socket when the component unmounts. */
    return () => {
      serviceRef.current?.disconnect();
    };
  /**
   * `onSnapshotUpdate` is intentionally excluded from the dependency array.
   * Including it would re-run this effect (and reconnect the socket) on every
   * render where the parent passes a new function reference — typically on every
   * render. The callback is captured inside the connect handler closure, so
   * re-registering on token change is sufficient.
   */
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  function requestRefresh() {
    serviceRef.current?.emit('snapshot:refresh');
  }

  return { status, lastFill, requestRefresh };
}
