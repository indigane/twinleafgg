import { InjectionToken } from '@angular/core';
import { Observable, Subject } from 'rxjs';
import { Format, GameState } from 'ptcg-server';

export type TransportMode = 'socket' | 'local';

export interface ReconnectionStatus {
  isReconnecting: boolean;
  currentAttempt: number;
  maxAttempts: number;
  nextRetryIn: number;
  lastDisconnectTime: number;
  error?: string;
}

export interface ReconnectionEvent {
  type: 'attempting' | 'success' | 'failed' | 'timeout' | 'manual_required';
  attempt?: number;
  maxAttempts?: number;
  nextRetryIn?: number;
  error?: string;
}

export interface ReconnectionConfig {
  maxAutoReconnectAttempts: number;
  reconnectIntervals: number[];
  preservationTimeoutMs: number;
}

export interface GameTransport {
  readonly mode: TransportMode;
  readonly connection: Observable<boolean>;
  readonly isEnabled: boolean;
  readonly isConnected: boolean;
  readonly reconnectionStatus$: Observable<ReconnectionStatus>;
  readonly reconnectionEvents$: Observable<ReconnectionEvent>;
  readonly rejoinSuccess$: Subject<GameState>;

  setServerUrl(apiUrl: string): void;
  updateAuthToken(authToken: string): void;
  enable(authToken: string): void;
  disable(): void;
  forceDisconnect(): void;

  emit<T, R>(message: string, data?: T): Observable<R>;
  on<T>(event: string, fn: (data: T) => void): void;
  off(message?: string): void;

  joinMatchmakingQueue(
    format: Format,
    deck: string[],
    artworks?: { code: string; artworkId?: number }[],
    deckId?: number,
    sleeveImagePath?: string
  ): Observable<any>;
  leaveMatchmakingQueue(): Observable<any>;

  setGameId(gameId: number): void;
  clearGameId(): void;
  tryRejoinAfterConnect(): void;
  tryRejoinGame(gameId: number): void;
  manualReconnect(): Observable<boolean>;
  updateReconnectionConfig(config: Partial<ReconnectionConfig>): void;
}

export const GAME_TRANSPORT = new InjectionToken<GameTransport>('GAME_TRANSPORT');
