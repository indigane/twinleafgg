import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, Subject, of, throwError } from 'rxjs';
import {
  AddPlayerAction,
  Base64,
  ClientInfo,
  CoreInfo,
  Format,
  GameInfo,
  GameSettings,
  GameState,
  PassTurnAction,
  Rank,
  ResolvePromptAction,
  State,
  StateSerializer,
  Store,
  UserInfo
} from 'ptcg-server';

import {
  GameTransport,
  ReconnectionConfig,
  ReconnectionStatus,
  ReconnectionEvent,
  TransportMode
} from '../game-transport';

interface LocalRuntime {
  id: number;
  settings: GameSettings;
  store: Store;
  clientIds: number[];
}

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
  private readonly serializer = new StateSerializer();
  private readonly base64 = new Base64();
  private readonly runtimes: LocalRuntime[] = [];
  private nextGameId = 1;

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
    this.runtimes.forEach(runtime => runtime.store.cleanup());
    this.runtimes.length = 0;
    this.nextGameId = 1;
  }

  public forceDisconnect(): void {
    this.connectionSubject.next(false);
  }

  public emit<T, R>(message: string, data?: T): Observable<R> {
    if (message === 'core:getInfo') {
      return of(this.buildCoreInfo() as unknown as R);
    }

    if (message === 'core:createGame') {
      return this.createGame(data as {
        deck: string[];
        gameSettings?: GameSettings;
      }) as Observable<R>;
    }

    if (message === 'game:join') {
      return this.joinGame(data as number) as Observable<R>;
    }

    if (message === 'game:getStatus') {
      return this.getGameStatus(data as number) as Observable<R>;
    }

    if (message === 'game:action:passTurn') {
      return this.passTurn(data as { gameId: number }) as Observable<R>;
    }

    if (message === 'game:action:resolvePrompt') {
      return this.resolvePrompt(data as { gameId: number; id: number; result: unknown }) as Observable<R>;
    }

    if (message === 'game:canUndo') {
      return of({ canUndo: false } as unknown as R);
    }

    if (message === 'game:action:undo') {
      return throwError(() => new Error('Local undo is not available yet.'));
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

  private createGame(params: { deck: string[]; gameSettings?: GameSettings }): Observable<GameState> {
    const settings = Object.assign(new GameSettings(), params.gameSettings || {});
    settings.recordingEnabled = false;

    const runtime: LocalRuntime = {
      id: this.nextGameId++,
      settings,
      store: new Store({
        onStateChange: (state: State) => {
          this.notify(`game[${runtime.id}]:stateChange`, {
            stateData: this.encodeState(state),
            playerStats: []
          });
          this.notify('core:gameInfo', this.buildGameInfo(runtime));
        }
      }),
      clientIds: [1]
    };

    runtime.store.state.rules = settings.rules;
    runtime.store.state.gameSettings = settings;

    runtime.store.dispatch(new AddPlayerAction(1, 'Local Player', params.deck));
    runtime.store.dispatch(new AddPlayerAction(2, 'Local Opponent', params.deck));

    this.runtimes.push(runtime);

    const gameInfo = this.buildGameInfo(runtime);
    this.notify('core:createGame', gameInfo);
    this.notify('core:gameInfo', gameInfo);

    return of(this.buildGameState(runtime));
  }

  private joinGame(gameId: number): Observable<GameState> {
    const runtime = this.getRuntime(gameId);
    if (!runtime) {
      return throwError(() => new Error(`Local game ${gameId} not found.`));
    }

    this.notify(`game[${runtime.id}]:join`, 1);
    return of(this.buildGameState(runtime));
  }

  private getGameStatus(gameId: number): Observable<GameState> {
    const runtime = this.getRuntime(gameId);
    if (!runtime) {
      return throwError(() => new Error(`Local game ${gameId} not found.`));
    }
    return of(this.buildGameState(runtime));
  }

  private passTurn(params: { gameId: number }): Observable<void> {
    const runtime = this.getRuntime(params.gameId);
    if (!runtime) {
      return throwError(() => new Error(`Local game ${params.gameId} not found.`));
    }

    try {
      runtime.store.dispatch(new PassTurnAction(1));
      return of(undefined);
    } catch (error) {
      return throwError(() => error instanceof Error ? error : new Error(String(error)));
    }
  }

  private resolvePrompt(params: { gameId: number; id: number; result: unknown }): Observable<void> {
    const runtime = this.getRuntime(params.gameId);
    if (!runtime) {
      return throwError(() => new Error(`Local game ${params.gameId} not found.`));
    }

    const prompt = runtime.store.state.prompts.find(item => item.id === params.id);
    if (!prompt) {
      return throwError(() => new Error(`Local prompt ${params.id} not found.`));
    }

    try {
      const decoded = prompt.decode(params.result, runtime.store.state);
      if (prompt.validate(decoded, runtime.store.state) === false) {
        return throwError(() => new Error('Local prompt validation failed.'));
      }
      runtime.store.dispatch(new ResolvePromptAction(params.id, decoded));
      return of(undefined);
    } catch (error) {
      return throwError(() => error instanceof Error ? error : new Error(String(error)));
    }
  }

  private buildCoreInfo(): CoreInfo {
    const clients: ClientInfo[] = [{ clientId: 1, userId: 1 }];
    const users: UserInfo[] = [{
      connected: true,
      userId: 1,
      name: 'Local Player',
      email: 'local-player@twinleaf.gg',
      registered: 1,
      lastSeen: Math.floor(Date.now() / 1000),
      ranking: 1000,
      rank: Rank.POKE,
      lastRankingChange: 0,
      avatarFile: '',
      roleId: 4
    }];

    return {
      clientId: 1,
      clients,
      users,
      games: this.runtimes.map(runtime => this.buildGameInfo(runtime))
    };
  }

  private buildGameInfo(runtime: LocalRuntime): GameInfo {
    const state = runtime.store.state;
    const players = state.players.map(player => ({
      clientId: player.id,
      name: player.name,
      prizes: player.prizes.reduce((sum, cardList) => sum + cardList.cards.length, 0),
      deck: player.deck.cards.length
    }));

    return {
      gameId: runtime.id,
      phase: state.phase,
      turn: state.turn,
      activePlayer: state.activePlayer,
      players,
      playerUserIds: [1, 2]
    };
  }

  private buildGameState(runtime: LocalRuntime): GameState {
    return {
      gameId: runtime.id,
      stateData: this.encodeState(runtime.store.state),
      clientIds: runtime.clientIds,
      recordingEnabled: runtime.settings.recordingEnabled,
      timeLimit: runtime.settings.timeLimit,
      playerStats: [],
      format: runtime.settings.format
    };
  }

  private encodeState(state: State): string {
    const serializedState = this.serializer.serialize(state);
    return this.base64.encode(serializedState);
  }

  private getRuntime(gameId: number): LocalRuntime | undefined {
    return this.runtimes.find(item => item.id === gameId);
  }

  private notify(event: string, data: unknown): void {
    this.callbacks
      .filter(callback => callback.event === event)
      .forEach(callback => callback.fn(data));
  }
}
