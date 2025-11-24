import { Observable } from 'rxjs';
import { Format } from 'ptcg-server';

// These interfaces are not exported from socket.service, so duplicating them here
// for the abstract class. A better approach might be to export them from a shared types file.
interface ReconnectionStatus {
  isReconnecting: boolean;
  currentAttempt: number;
  maxAttempts: number;
  nextRetryIn: number;
  lastDisconnectTime: number;
  error?: string;
}

interface ReconnectionEvent {
  type: 'attempting' | 'success' | 'failed' | 'timeout' | 'manual_required';
  attempt?: number;
  maxAttempts?: number;
  nextRetryIn?: number;
  error?: string;
}

export abstract class AbstractSocketService {
  abstract connection: Observable<boolean>;
  abstract isEnabled: boolean;
  abstract isConnected: boolean;
  abstract reconnectionStatus$: Observable<ReconnectionStatus>;
  abstract reconnectionEvents$: Observable<ReconnectionEvent>;

  abstract setServerUrl(apiUrl: string): void;
  abstract joinMatchmakingQueue(format: Format, deck: string[], artworks?: { code: string; artworkId?: number }[]): Observable<any>;
  abstract leaveMatchmakingQueue(): Observable<any>;
  abstract enable(authToken: string): void;
  abstract disable(): void;
  abstract emit<T, R>(message: string, data?: T): Observable<R>;
  abstract on<T>(event: string, fn: (data: T) => void): void;
  abstract off(message?: string): void;
  abstract setGameId(gameId: number): void;
  abstract clearGameId(): void;
  abstract manualReconnect(): Observable<boolean>;
}
