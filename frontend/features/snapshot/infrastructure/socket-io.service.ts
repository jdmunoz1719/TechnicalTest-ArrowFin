'use client';

/**
 * Concrete implementation of ISocketService using socket.io-client.
 * Token passed in socket.auth (not query params — query params appear in server logs).
 * Forces WebSocket transport (no polling fallback).
 * Reconnection: 5 attempts, 2s delay.
 */
import { io, Socket } from 'socket.io-client';
import type { ISocketService, SocketHandlers } from '../domain/socket.service.port';

const WS_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

export class SocketIoService implements ISocketService {
  private socket: Socket | null = null;

  connect(namespace: string, token: string, handlers: SocketHandlers): void {
    if (this.socket?.connected) this.socket.disconnect();

    // Token in socket.io auth — NOT query param (avoids server log exposure)
    this.socket = io(`${WS_URL}/${namespace}`, {
      auth: { token },
      transports: ['websocket'],
      reconnectionAttempts: 5,
      reconnectionDelay: 2000,
    });

    this.socket.on('connect', handlers.onConnected);
    this.socket.on('connected', handlers.onConnected);
    this.socket.on('snapshot:update', handlers.onSnapshotUpdate);
    this.socket.on('disconnect', handlers.onDisconnect);
    this.socket.on('connect_error', handlers.onError);
    this.socket.on('error', () => {
      handlers.onError();
      this.socket?.disconnect();
    });
  }

  disconnect(): void {
    this.socket?.disconnect();
    this.socket = null;
  }

  emit(event: string, data?: unknown): void {
    this.socket?.emit(event, data);
  }
}
