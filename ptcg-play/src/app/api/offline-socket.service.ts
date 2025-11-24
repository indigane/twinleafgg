import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, of, throwError, EMPTY } from 'rxjs';
import { Format } from 'ptcg-server';

import { AbstractSocketService } from './abstract-socket.service';
import { LocalSocket } from './local-socket';
import { ApiError } from './api.error';
import { ApiErrorEnum } from 'ptcg-server';

// Minimal implementations for interfaces that are not relevant for offline mode
const MOCK_RECONNECTION_STATUS = {
  isReconnecting: false, currentAttempt: 0, maxAttempts: 0,
  nextRetryIn: 0, lastDisconnectTime: 0
};

@Injectable()
export class OfflineSocketService extends AbstractSocketService {

  private localSocket: LocalSocket;
  private enabled = false;
  private connectionSubject = new BehaviorSubject<boolean>(false);

  // Mock observables for properties that are not used in offline mode
  public reconnectionStatus$ = of(MOCK_RECONNECTION_STATUS);
  public reconnectionEvents$ = EMPTY;

  constructor() {
    super();
    this.localSocket = new LocalSocket();
  }

  // Public properties from AbstractSocketService
  get connection(): Observable<boolean> { return this.connectionSubject.asObservable(); }
  get isEnabled(): boolean { return this.enabled; }
  get isConnected(): boolean { return this.enabled; }

  // Public methods from AbstractSocketService
  public setServerUrl(apiUrl: string): void { /* No-op for offline */ }

  public joinMatchmakingQueue(format: Format, deck: string[], artworks?: { code: string; artworkId?: number }[]): Observable<any> {
    return throwError(new ApiError(ApiErrorEnum.MATCHMAKING_NOT_AVAILABLE));
  }

  public leaveMatchmakingQueue(): Observable<any> {
    return throwError(new ApiError(ApiErrorEnum.MATCHMAKING_NOT_AVAILABLE));
  }

  public enable(authToken: string): void {
    if (this.enabled) { return; }
    this.enabled = true;
    this.connectionSubject.next(true);

    // In a real implementation, the worker would be created and set here
    // For now, we'll assume it's set from outside
  }

  public disable(): void {
    if (!this.enabled) { return; }
    this.enabled = false;
    this.connectionSubject.next(false);
  }

  public emit<T, R>(message: string, data?: T): Observable<R> {
    return this.localSocket.emit(message, data);
  }

  public on<T>(event: string, fn: (data: T) => void): void {
    this.localSocket.on(event, fn);
  }

  public off(message?: string): void {
    this.localSocket.off(message);
  }

  public setGameId(gameId: number): void { /* No-op for offline */ }
  public clearGameId(): void { /* No-op for offline */ }
  public manualReconnect(): Observable<boolean> { return of(true); }

  // Method to connect the worker
  public setWorker(worker: Worker): void {
    this.localSocket.setWorker(worker);
  }
}
