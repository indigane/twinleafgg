import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, Subject, of, throwError } from 'rxjs';
import { Format, GameState, CoreInfo } from 'ptcg-server';

import {
  GameTransport,
  ReconnectionConfig,
  ReconnectionStatus,
  ReconnectionEvent,
  TransportMode
} from '../game-transport';

@Injectable()
export class LocalGameTransportService implements GameTransport {

  public readonly mode: TransportMode = 'local';
  public readonly rejoinSuccess$ = new Subject<GameState>();

  private readonly connectionSubject = new BehaviorSubject<boolean>(true);
  private readonly reconnectionStatusSubject = new BehaviorSubject<ReconnectionStatus>({
    isReconnecting: false,
    currentAttempt: 0,
    maxAttempts: 0,
    nextRetryIn: 0,
    lastDisconnectTime: 0
  });
  private readonly reconnectionEventsSubject = new Subject<ReconnectionEvent>();

  private enabled = true;
  private callbacks: { event: string; fn: (data: any) => void }[] = [];

  public get connection(): Observable<boolean> {
    return this.connectionSubject.asObservable();
  }

  public get isEnabled(): boolean {
    return this.enabled;
  }

  public get isConnected(): boolean {
    return this.connectionSubject.value;
  }

  public get reconnectionStatus$(): Observable<ReconnectionStatus> {
    return this.reconnectionStatusSubject.asObservable();
  }

  public get reconnectionEvents$(): Observable<ReconnectionEvent> {
    return this.reconnectionEventsSubject.asObservable();
  }

  public setServerUrl(apiUrl: string): void {
    // Local transport runs in-browser; no remote server URL needed.
  }

  public enable(authToken: string): void {
    this.enabled = true;
    this.connectionSubject.next(true);
  }

  public disable(): void {
    this.enabled = false;
    this.connectionSubject.next(false);
    this.off();
  }

  public forceDisconnect(): void {
    this.connectionSubject.next(false);
  }

  public emit<T, R>(message: string, data?: T): Observable<R> {
    if (message === 'core:getInfo') {
      const coreInfo: CoreInfo = {
        clientId: 1,
        clients: [],
        users: [],
        games: []
      };
      return of(coreInfo as unknown as R);
    }

    return throwError(() => new Error(`Local transport does not yet handle '${message}'.`));
  }

  public on<T>(event: string, fn: (data: T) => void): void {
    this.callbacks.push({ event, fn: fn as (data: any) => void });
  }

  public off(message?: string): void {
    this.callbacks = this.callbacks.filter(callback => {
      if (message === undefined || message === callback.event) {
        return false;
      }
      return true;
    });
  }

  public joinMatchmakingQueue(
    format: Format,
    deck: string[],
    artworks?: { code: string; artworkId?: number }[],
    deckId?: number,
    sleeveImagePath?: string
  ): Observable<any> {
    return throwError(() => new Error('Local transport does not support matchmaking queue.'));
  }

  public leaveMatchmakingQueue(): Observable<any> {
    return of(undefined);
  }

  public setGameId(gameId: number): void {
    // noop for initial local transport scaffold.
  }

  public clearGameId(): void {
    // noop for initial local transport scaffold.
  }

  public tryRejoinAfterConnect(): void {
    // noop for initial local transport scaffold.
  }

  public tryRejoinGame(gameId: number): void {
    // noop for initial local transport scaffold.
  }

  public manualReconnect(): Observable<boolean> {
    this.connectionSubject.next(true);
    return of(true);
  }

  public updateReconnectionConfig(config: Partial<ReconnectionConfig>): void {
    // noop for initial local transport scaffold.
  }
}
