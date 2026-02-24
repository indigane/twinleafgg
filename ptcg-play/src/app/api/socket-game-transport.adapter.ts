import { Injectable } from '@angular/core';
import { Observable, Subject } from 'rxjs';
import { Format, GameState } from 'ptcg-server';

import {
  GameTransport,
  ReconnectionConfig,
  ReconnectionEvent,
  ReconnectionStatus,
  TransportMode
} from './game-transport';
import { SocketService } from './socket.service';

@Injectable()
export class SocketGameTransportAdapter implements GameTransport {

  public readonly mode: TransportMode = 'socket';

  constructor(private socketService: SocketService) {
  }

  public get connection(): Observable<boolean> {
    return this.socketService.connection;
  }

  public get isEnabled(): boolean {
    return this.socketService.isEnabled;
  }

  public get isConnected(): boolean {
    return this.socketService.isConnected;
  }

  public get reconnectionStatus$(): Observable<ReconnectionStatus> {
    return this.socketService.reconnectionStatus$;
  }

  public get reconnectionEvents$(): Observable<ReconnectionEvent> {
    return this.socketService.reconnectionEvents$;
  }

  public get rejoinSuccess$(): Subject<GameState> {
    return this.socketService.rejoinSuccess$;
  }

  public setServerUrl(apiUrl: string): void {
    this.socketService.setServerUrl(apiUrl);
  }

  public enable(authToken: string): void {
    this.socketService.enable(authToken);
  }

  public updateAuthToken(authToken: string): void {
    this.socketService.updateAuthToken(authToken);
  }

  public disable(): void {
    this.socketService.disable();
  }

  public forceDisconnect(): void {
    this.socketService.forceDisconnect();
  }

  public emit<T, R>(message: string, data?: T): Observable<R> {
    return this.socketService.emit<T, R>(message, data);
  }

  public on<T>(event: string, fn: (data: T) => void): void {
    this.socketService.on(event, fn);
  }

  public off(message?: string): void {
    this.socketService.off(message);
  }

  public joinMatchmakingQueue(
    format: Format,
    deck: string[],
    artworks?: { code: string; artworkId?: number }[],
    deckId?: number,
    sleeveImagePath?: string
  ): Observable<any> {
    return this.socketService.joinMatchmakingQueue(format, deck, artworks, deckId, sleeveImagePath);
  }

  public leaveMatchmakingQueue(): Observable<any> {
    return this.socketService.leaveMatchmakingQueue();
  }

  public setGameId(gameId: number): void {
    this.socketService.setGameId(gameId);
  }

  public clearGameId(): void {
    this.socketService.clearGameId();
  }

  public tryRejoinAfterConnect(): void {
    this.socketService.tryRejoinAfterConnect();
  }

  public tryRejoinGame(gameId: number): void {
    this.socketService.tryRejoinGame(gameId);
  }

  public manualReconnect(): Observable<boolean> {
    return this.socketService.manualReconnect();
  }

  public updateReconnectionConfig(config: Partial<ReconnectionConfig>): void {
    this.socketService.updateReconnectionConfig(config);
  }
}
