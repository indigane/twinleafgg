import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, Subject, of, throwError } from 'rxjs';
import {
  AddPlayerAction,
  AppendLogAction,
  Arbiter,
  AttackAction,
  Base64,
  CardTarget,
  ChangeAvatarAction,
  ConcedeAction,
  ClientInfo,
  CoreInfo,
  Format,
  GameInfo,
  GamePhase,
  GameSettings,
  GameState,
  GameLog,
  PassTurnAction,
  PlayCardAction,
  PlayerStats,
  ReorderBenchAction,
  ReorderHandAction,
  ResolvePromptAction,
  RetreatAction,
  SimpleTacticsAi,
  State,
  StateSerializer,
  Store,
  UseAbilityAction,
  UseEnergyAbilityAction,
  UseStadiumAction,
  UseTrainerAbilityAction,
  allPromptResolvers,
  allSimpleTactics,
  defaultArbiterOptions,
  defaultStateScores,
  UserInfo
} from 'ptcg-server';

import {
  GameTransport,
  ReconnectionConfig,
  ReconnectionStatus,
  ReconnectionEvent,
  TransportMode
} from '../game-transport';
import {
  createLocalPlayerUserInfo,
  LOCAL_OPPONENT_ID,
  LOCAL_PLAYER_ID,
  LOCAL_PLAYER_NAME
} from './local-player-profile';
import { ensureCardManagerInitialized } from './local-cards-bootstrap';

interface LocalRuntime {
  id: number;
  settings: GameSettings;
  store: Store;
  arbiter: Arbiter;
  clientIds: number[];
  history: any[];
  botAi: SimpleTacticsAi;
  botRunning: boolean;
  botDeck?: string[];  // Custom deck for bot, if specified
  matchEndCallback?: (result: { winner: 'player' | 'bot' | 'draw'; reason: string }) => void;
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
  private lastKnownGameId?: number;

  /** Pending bot decks for games not yet created */
  private pendingBotDecks = new Map<number, string[]>();
  private nextBotDeck: string[] | null = null;

  /** Callbacks for match end events (for integration API) */
  private matchEndCallbacks = new Map<number, (result: { winner: 'player' | 'bot' | 'draw'; reason: string }) => void>();
  private nextMatchEndCallback: ((result: { winner: 'player' | 'bot' | 'draw'; reason: string }) => void) | null = null;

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

  public updateAuthToken(authToken: string): void {
    // noop for local transport.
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
    this.lastKnownGameId = undefined;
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

    if (message === 'game:leave') {
      return this.leaveGame(data as number) as Observable<R>;
    }

    if (message === 'game:rejoin') {
      return this.rejoinGame(data as { gameId: number }) as Observable<R>;
    }

    if (message === 'game:getStatus') {
      return this.getGameStatus(data as number) as Observable<R>;
    }

    if (message === 'game:action:passTurn') {
      return this.passTurn(data as { gameId: number }) as Observable<R>;
    }

    if (message === 'game:action:ability') {
      return this.ability(data as { gameId: number; ability: string; target: CardTarget }) as Observable<R>;
    }

    if (message === 'game:action:trainerAbility') {
      return this.trainerAbility(data as { gameId: number; ability: string; target: CardTarget }) as Observable<R>;
    }

    if (message === 'game:action:energyAbility') {
      return this.energyAbility(data as { gameId: number; ability: string; target: CardTarget }) as Observable<R>;
    }

    if (message === 'game:action:attack') {
      return this.attack(data as { gameId: number; attack: string }) as Observable<R>;
    }

    if (message === 'game:action:stadium') {
      return this.stadium(data as { gameId: number }) as Observable<R>;
    }

    if (message === 'game:action:play') {
      return this.play(data as { gameId: number; deck: string[] }) as Observable<R>;
    }

    if (message === 'game:action:playCard') {
      return this.playCard(data as { gameId: number; handIndex: number; target: CardTarget }) as Observable<R>;
    }

    if (message === 'game:action:reorderBench') {
      return this.reorderBench(data as { gameId: number; from: number; to: number }) as Observable<R>;
    }

    if (message === 'game:action:reorderHand') {
      return this.reorderHand(data as { gameId: number; order: number[] }) as Observable<R>;
    }

    if (message === 'game:action:retreat') {
      return this.retreat(data as { gameId: number; to: number }) as Observable<R>;
    }

    if (message === 'game:action:resolvePrompt') {
      return this.resolvePrompt(data as { gameId: number; id: number; result: unknown }) as Observable<R>;
    }

    if (message === 'game:action:appendLog') {
      return this.appendLog(data as { gameId: number; message: string }) as Observable<R>;
    }

    if (message === 'game:action:changeAvatar') {
      return this.changeAvatar(data as { gameId: number; avatarName: string }) as Observable<R>;
    }

    if (message === 'game:concede') {
      return this.concede(data as { gameId: number }) as Observable<R>;
    }

    if (message === 'game:canUndo') {
      return this.canUndo(data as { gameId: number }) as Observable<R>;
    }

    if (message === 'game:action:undo') {
      return this.undo(data as { gameId: number }) as Observable<R>;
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
    this.lastKnownGameId = gameId;
  }

  public clearGameId(): void {
    this.lastKnownGameId = undefined;
  }

  public tryRejoinAfterConnect(): void {
    if (this.lastKnownGameId !== undefined) {
      this.tryRejoinGame(this.lastKnownGameId);
    }
  }

  public tryRejoinGame(gameId: number): void {
    const runtime = this.getRuntime(gameId);
    if (!runtime) {
      return;
    }
    this.lastKnownGameId = gameId;
    this.rejoinSuccess$.next(this.buildGameState(runtime));
  }

  public manualReconnect(): Observable<boolean> {
    this.connectionSubject.next(true);
    return of(true);
  }

  public updateReconnectionConfig(config: Partial<ReconnectionConfig>): void {
    // noop for initial local transport scaffold.
  }

  /**
   * Set a custom deck for the bot opponent for a specific game.
   * Must be called before the game is created.
   */
  public setBotDeck(gameId: number, deck: string[]): void {
    this.pendingBotDecks.set(gameId, deck);
  }

  /**
   * Set a custom deck for the bot in the next game created.
   * Used when the game ID is not yet known.
   */
  public setNextBotDeck(deck: string[]): void {
    this.nextBotDeck = deck;
  }

  /**
   * Set a callback to be invoked when a match ends.
   * Used by the integration API to report match results.
   */
  public onMatchEnd(
    gameId: number,
    callback: (result: { winner: 'player' | 'bot' | 'draw'; reason: string }) => void
  ): void {
    this.matchEndCallbacks.set(gameId, callback);
  }

  /**
   * Set a callback to be invoked when the next match ends.
   * Used when the game ID is not yet known.
   */
  public onNextMatchEnd(
    callback: (result: { winner: 'player' | 'bot' | 'draw'; reason: string }) => void
  ): void {
    this.nextMatchEndCallback = callback;
  }

  private createGame(params: { deck: string[]; gameSettings?: GameSettings }): Observable<GameState> {
    // Ensure CardManager is populated before any game operations
    ensureCardManagerInitialized();

    const settings = Object.assign(new GameSettings(), params.gameSettings || {});
    settings.recordingEnabled = false;

    const arbiter = new Arbiter();

    // Create a partial runtime first so we can reference it in the onStateChange callback
    const runtime: LocalRuntime = {
      id: this.nextGameId++,
      settings,
      store: undefined as any, // Will be set below
      arbiter,
      clientIds: [LOCAL_PLAYER_ID, LOCAL_OPPONENT_ID],
      history: [],
      botAi: undefined as any, // Will be set below
      botRunning: false
    };

    // Check for a pending bot deck or pending match callback
    // First check ID-specific, then "next" fields
    let botDeck = this.pendingBotDecks.get(runtime.id);
    if (botDeck) {
      this.pendingBotDecks.delete(runtime.id);
    } else if (this.nextBotDeck) {
      botDeck = this.nextBotDeck;
      this.nextBotDeck = null;
    } else {
      botDeck = params.deck;
    }

    let matchEndCallback = this.matchEndCallbacks.get(runtime.id);
    if (matchEndCallback) {
      this.matchEndCallbacks.delete(runtime.id);
    } else if (this.nextMatchEndCallback) {
      matchEndCallback = this.nextMatchEndCallback;
      this.nextMatchEndCallback = null;
    }

    if (matchEndCallback) {
      runtime.matchEndCallback = matchEndCallback;
    }

    runtime.store = new Store({
      onStateChange: (state: State) => {
        // Handle arbiter prompts (CoinFlipPrompt, ShuffleDeckPrompt) before notifying clients
        if (this.handleArbiterPrompts(runtime, state)) {
          return;
        }

        const playerStats = this.buildPlayerStats(runtime);
        this.notify(`game[${runtime.id}]:stateChange`, {
          stateData: this.encodeState(state),
          playerStats
        });
        this.notify(`game[${runtime.id}]:timerUpdate`, { playerStats });
        this.notify('core:gameInfo', this.buildGameInfo(runtime));

        if (state.phase === GamePhase.FINISHED) {
          // Report match result before cleanup
          this.reportMatchResult(runtime, state);

          this.notify('core:deleteGame', runtime.id);
          this.removeRuntime(runtime.id);
        }
      }
    });

    runtime.botAi = new SimpleTacticsAi(
      { id: LOCAL_OPPONENT_ID } as any,
      {
        tactics: allSimpleTactics,
        promptResolvers: allPromptResolvers,
        scores: defaultStateScores,
        arbiter: defaultArbiterOptions
      },
      botDeck
    );

    runtime.store.state.rules = settings.rules;
    runtime.store.state.gameSettings = settings;

    runtime.store.dispatch(new AddPlayerAction(LOCAL_PLAYER_ID, LOCAL_PLAYER_NAME, params.deck));
    runtime.store.dispatch(new AddPlayerAction(LOCAL_OPPONENT_ID, 'Local Opponent', botDeck));

    this.runtimes.push(runtime);

    this.runBotUntilStable(runtime);

    const gameInfo = this.buildGameInfo(runtime);
    this.lastKnownGameId = runtime.id;
    this.notify('core:createGame', gameInfo);
    this.notify('core:gameInfo', gameInfo);

    return of(this.buildGameState(runtime));
  }

  private joinGame(gameId: number): Observable<GameState> {
    const runtime = this.getRuntime(gameId);
    if (!runtime) {
      return throwError(() => new Error(`Local game ${gameId} not found.`));
    }

    this.lastKnownGameId = runtime.id;
    this.notify(`game[${runtime.id}]:join`, LOCAL_PLAYER_ID);
    return of(this.buildGameState(runtime));
  }

  private leaveGame(gameId: number): Observable<void> {
    const runtime = this.getRuntime(gameId);
    if (!runtime) {
      return throwError(() => new Error(`Local game ${gameId} not found.`));
    }

    this.notify(`game[${runtime.id}]:leave`, LOCAL_PLAYER_ID);
    this.notify('core:deleteGame', runtime.id);
    this.removeRuntime(runtime.id);
    if (this.lastKnownGameId === runtime.id) {
      this.lastKnownGameId = undefined;
    }
    return of(undefined);
  }

  private rejoinGame(params: { gameId: number }): Observable<GameState> {
    return this.joinGame(params.gameId);
  }

  private getGameStatus(gameId: number): Observable<GameState> {
    const runtime = this.getRuntime(gameId);
    if (!runtime) {
      return throwError(() => new Error(`Local game ${gameId} not found.`));
    }
    return of(this.buildGameState(runtime));
  }

  private passTurn(params: { gameId: number }): Observable<void> {
    return this.dispatchForGame(params.gameId, new PassTurnAction(LOCAL_PLAYER_ID));
  }

  private ability(params: { gameId: number; ability: string; target: CardTarget }): Observable<void> {
    return this.dispatchForGame(params.gameId, new UseAbilityAction(LOCAL_PLAYER_ID, params.ability, params.target));
  }

  private trainerAbility(params: { gameId: number; ability: string; target: CardTarget }): Observable<void> {
    return this.dispatchForGame(params.gameId, new UseTrainerAbilityAction(LOCAL_PLAYER_ID, params.ability, params.target));
  }

  private energyAbility(params: { gameId: number; ability: string; target: CardTarget }): Observable<void> {
    return this.dispatchForGame(params.gameId, new UseEnergyAbilityAction(LOCAL_PLAYER_ID, params.ability, params.target));
  }

  private attack(params: { gameId: number; attack: string }): Observable<void> {
    return this.dispatchForGame(params.gameId, new AttackAction(LOCAL_PLAYER_ID, params.attack));
  }

  private stadium(params: { gameId: number }): Observable<void> {
    return this.dispatchForGame(params.gameId, new UseStadiumAction(LOCAL_PLAYER_ID));
  }

  private play(params: { gameId: number; deck: string[] }): Observable<void> {
    const runtime = this.getRuntime(params.gameId);
    if (!runtime) {
      return throwError(() => new Error(`Local game ${params.gameId} not found.`));
    }

    if (runtime.store.state.phase !== GamePhase.WAITING_FOR_PLAYERS) {
      return of(undefined);
    }

    return this.dispatchForGame(params.gameId, new AddPlayerAction(LOCAL_PLAYER_ID, LOCAL_PLAYER_NAME, params.deck));
  }

  private playCard(params: { gameId: number; handIndex: number; target: CardTarget }): Observable<void> {
    return this.dispatchForGame(params.gameId, new PlayCardAction(LOCAL_PLAYER_ID, params.handIndex, params.target));
  }

  private reorderBench(params: { gameId: number; from: number; to: number }): Observable<void> {
    return this.dispatchForGame(params.gameId, new ReorderBenchAction(LOCAL_PLAYER_ID, params.from, params.to));
  }

  private reorderHand(params: { gameId: number; order: number[] }): Observable<void> {
    return this.dispatchForGame(params.gameId, new ReorderHandAction(LOCAL_PLAYER_ID, params.order));
  }

  private retreat(params: { gameId: number; to: number }): Observable<void> {
    return this.dispatchForGame(params.gameId, new RetreatAction(LOCAL_PLAYER_ID, params.to));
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
    if ((prompt as any).playerId !== LOCAL_PLAYER_ID) {
      return throwError(() => new Error('Local prompt is not owned by active local player.'));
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

  private appendLog(params: { gameId: number; message: string }): Observable<void> {
    return this.dispatchForGame(params.gameId, new AppendLogAction(LOCAL_PLAYER_ID, GameLog.LOG_TEXT, { text: params.message || '' }));
  }

  private changeAvatar(params: { gameId: number; avatarName: string }): Observable<void> {
    return this.dispatchForGame(params.gameId, new ChangeAvatarAction(LOCAL_PLAYER_ID, params.avatarName));
  }

  private concede(params: { gameId: number }): Observable<void> {
    return this.dispatchForGame(params.gameId, new ConcedeAction(LOCAL_PLAYER_ID));
  }

  private canUndo(params: { gameId: number }): Observable<{ canUndo: boolean }> {
    const runtime = this.getRuntime(params.gameId);
    if (!runtime) {
      return of({ canUndo: false });
    }

    const activePlayer = runtime.store.state.players[runtime.store.state.activePlayer];
    const isLocalPlayersTurn = activePlayer !== undefined && activePlayer.id === LOCAL_PLAYER_ID;
    return of({ canUndo: isLocalPlayersTurn && runtime.history.length > 0 });
  }

  private undo(params: { gameId: number }): Observable<void> {
    const runtime = this.getRuntime(params.gameId);
    if (!runtime) {
      return throwError(() => new Error(`Local game ${params.gameId} not found.`));
    }

    const previous = runtime.history.pop();
    if (previous === undefined) {
      return throwError(() => new Error('Local undo is not available yet.'));
    }

    this.notify(`game[${runtime.id}]:undoing`, { playerName: LOCAL_PLAYER_NAME });

    runtime.store.state = this.serializer.deserialize(previous as any);

    const playerStats = this.buildPlayerStats(runtime);
    this.notify(`game[${runtime.id}]:stateChange`, {
      stateData: this.encodeState(runtime.store.state),
      playerStats
    });
    this.notify(`game[${runtime.id}]:timerUpdate`, { playerStats });
    this.notify('core:gameInfo', this.buildGameInfo(runtime));
    return of(undefined);
  }

  private buildCoreInfo(): CoreInfo {
    const clients: ClientInfo[] = [{ clientId: LOCAL_PLAYER_ID, userId: LOCAL_PLAYER_ID }];
    const users: UserInfo[] = [createLocalPlayerUserInfo()];

    return {
      clientId: LOCAL_PLAYER_ID,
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
      playerUserIds: [LOCAL_PLAYER_ID, LOCAL_OPPONENT_ID]
    };
  }

  private buildGameState(runtime: LocalRuntime): GameState {
    return {
      gameId: runtime.id,
      stateData: this.encodeState(runtime.store.state),
      clientIds: runtime.clientIds,
      recordingEnabled: runtime.settings.recordingEnabled,
      timeLimit: runtime.settings.timeLimit,
      playerStats: this.buildPlayerStats(runtime),
      format: runtime.settings.format
    };
  }

  private buildPlayerStats(runtime: LocalRuntime): PlayerStats[] {
    const timeLimit = runtime.settings.timeLimit ?? 0;
    return runtime.store.state.players.map(player => ({
      clientId: player.id,
      isTimeRunning: false,
      invalidMoves: 0,
      timeLeft: timeLimit
    }));
  }

  private encodeState(state: State): string {
    const serializedState = this.serializer.serialize(state);
    return this.base64.encode(serializedState);
  }

  private getRuntime(gameId: number): LocalRuntime | undefined {
    return this.runtimes.find(item => item.id === gameId);
  }

  private removeRuntime(gameId: number): void {
    const runtimeIndex = this.runtimes.findIndex(item => item.id === gameId);
    if (runtimeIndex === -1) {
      return;
    }
    if (this.lastKnownGameId === gameId) {
      this.lastKnownGameId = undefined;
    }
    this.runtimes[runtimeIndex].store.cleanup();
    this.runtimes.splice(runtimeIndex, 1);
  }

  private dispatchForGame(gameId: number, action: object): Observable<void> {
    const runtime = this.getRuntime(gameId);
    if (!runtime) {
      return throwError(new Error(`Local game ${gameId} not found.`));
    }

    try {
      runtime.history.push(this.serializer.serialize(runtime.store.state));
      runtime.store.dispatch(action as any);
      this.runBotUntilStable(runtime);
      return of(undefined);
    } catch (error) {
      runtime.history.pop();
      // Handle GameError objects (which have a `message` property but aren't Error instances)
      // as well as standard Error instances
      // Note: Using throwError(error) directly for RxJS 6 compatibility
      if (error instanceof Error) {
        return throwError(error);
      } else if (error && typeof error === 'object' && 'message' in error) {
        // GameError or similar objects with a message property
        return throwError(new Error((error as { message: string }).message));
      } else {
        return throwError(new Error(String(error)));
      }
    }
  }

  /**
   * Handle arbiter prompts (CoinFlipPrompt, ShuffleDeckPrompt) automatically.
   * These prompts don't require player input and should be resolved by the arbiter.
   * Returns true if a prompt was resolved (caller should skip further processing).
   */
  private handleArbiterPrompts(runtime: LocalRuntime, state: State): boolean {
    const unresolved = state.prompts.filter(item => item.result === undefined);

    for (const prompt of unresolved) {
      const action = runtime.arbiter.resolvePrompt(state, prompt);
      if (action !== undefined) {
        runtime.store.dispatch(action);
        return true;
      }
    }

    // After arbiter prompts are handled (or if there are none), run the bot
    // This ensures the bot responds to prompts like ChooseCardsPrompt for active Pokemon
    this.runBotUntilStable(runtime);

    return false;
  }

  private runBotUntilStable(runtime: LocalRuntime): void {
    if (runtime.botRunning) {
      return;
    }

    runtime.botRunning = true;
    try {
      let steps = 0;
      while (steps < 200) {
        const action = runtime.botAi.decodeNextAction(runtime.store.state);
        if (!action) {
          break;
        }

        try {
          runtime.store.dispatch(action as any);
        } catch {
          break;
        }

        steps += 1;
      }
    } finally {
      runtime.botRunning = false;
    }
  }

  /**
   * Determine match result and invoke callback if registered.
   */
  private reportMatchResult(runtime: LocalRuntime, state: State): void {
    if (!runtime.matchEndCallback) {
      return;
    }

    // Determine winner based on game state
    let winner: 'player' | 'bot' | 'draw' = 'draw';
    let reason = 'unknown';

    // Find player and opponent
    const playerIndex = state.players.findIndex(p => p.id === LOCAL_PLAYER_ID);
    const botIndex = state.players.findIndex(p => p.id === LOCAL_OPPONENT_ID);

    if (playerIndex === -1 || botIndex === -1) {
      reason = 'game_incomplete';
    } else {
      const player = state.players[playerIndex];
      const bot = state.players[botIndex];

      // Check win conditions:
      // 1. All prizes taken
      const playerPrizeCount = player.prizes.reduce((sum, cl) => sum + cl.cards.length, 0);
      const botPrizeCount = bot.prizes.reduce((sum, cl) => sum + cl.cards.length, 0);

      if (playerPrizeCount === 0 && botPrizeCount > 0) {
        winner = 'player';
        reason = 'prizes';
      } else if (botPrizeCount === 0 && playerPrizeCount > 0) {
        winner = 'bot';
        reason = 'prizes';
      }

      // 2. No Pokemon in play (knockout)
      const playerHasPokemon = player.active.cards.length > 0 || player.bench.some(b => b.cards.length > 0);
      const botHasPokemon = bot.active.cards.length > 0 || bot.bench.some(b => b.cards.length > 0);

      if (!botHasPokemon && playerHasPokemon) {
        winner = 'player';
        reason = 'knockout';
      } else if (!playerHasPokemon && botHasPokemon) {
        winner = 'bot';
        reason = 'knockout';
      }

      // 3. Deck out (couldn't draw)
      // This is harder to detect after the fact, but we check deck emptiness
      if (player.deck.cards.length === 0 && bot.deck.cards.length > 0) {
        // Player might have decked out
        if (winner === 'draw') {
          winner = 'bot';
          reason = 'deckout';
        }
      } else if (bot.deck.cards.length === 0 && player.deck.cards.length > 0) {
        if (winner === 'draw') {
          winner = 'player';
          reason = 'deckout';
        }
      }

      // 4. Concede (check winner field if available)
      if (state.winner !== undefined) {
        if (state.winner === playerIndex) {
          winner = 'player';
          if (reason === 'unknown') reason = 'opponent_concede';
        } else if (state.winner === botIndex) {
          winner = 'bot';
          if (reason === 'unknown') reason = 'player_concede';
        }
      }
    }

    try {
      runtime.matchEndCallback({ winner, reason });
    } catch (e) {
      console.error('[LocalGameTransport] Match end callback error:', e);
    }
  }

  private notify(event: string, data: unknown): void {
    this.callbacks
      .filter(callback => callback.event === event)
      .forEach(callback => callback.fn(data));
  }
}
