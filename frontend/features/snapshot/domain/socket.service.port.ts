/**
 * Port for WebSocket operations.
 * Defines connect/disconnect/emit and the SocketHandlers callbacks.
 * SocketStatus type is exported here so LiveBadge and useTradeSocket share
 * the same type without circular imports.
 */
import type { SnapshotUpdatePayload } from './snapshot.entity';

/** Represents the current state of the WebSocket connection. */
export type SocketStatus = 'connecting' | 'connected' | 'disconnected' | 'error';

/** Event callbacks registered when connecting to the socket. */
export interface SocketHandlers {
  onConnected: () => void;
  onSnapshotUpdate: (payload: SnapshotUpdatePayload) => void;
  onDisconnect: () => void;
  onError: () => void;
}

export interface ISocketService {
  /** Opens a socket connection to the given namespace and registers event handlers. */
  connect(namespace: string, token: string, handlers: SocketHandlers): void;
  /** Closes the socket connection and releases the instance. */
  disconnect(): void;
  /** Emits an event to the server over the active socket. */
  emit(event: string, data?: unknown): void;
}
