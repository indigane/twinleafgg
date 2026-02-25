import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { first } from 'rxjs/operators';
import { Format, GameState } from 'ptcg-server';

import { MainService } from '../services/main.service';
import { GameService } from '../services/game.service';
import { createLocalGameSettings } from './local-game-settings';
import { getLocalStarterDeck } from './local-starter-deck';
import { LocalGameTransportService } from './local-game-transport.service';
import { ensureCardManagerInitialized } from './local-cards-bootstrap';

@Injectable({
  providedIn: 'root'
})
export class LocalMatchFlowService {

  constructor(
    private mainService: MainService,
    private gameService: GameService,
    private localTransport: LocalGameTransportService
  ) {
  }

  /**
   * Create a local game with the default starter deck.
   */
  public createLocalGame(): Observable<GameState> {
    return this.mainService.createGame(getLocalStarterDeck(), createLocalGameSettings()) as Observable<GameState>;
  }

  /**
   * Play/join a local game with the default starter deck.
   */
  public playLocalGame(gameId: number): void {
    this.gameService.play(gameId, getLocalStarterDeck());
  }

  /**
   * Create and join a local game with custom decks.
   * Used by the integration API for external deck specification.
   *
   * @param playerDeck Array of card fullNames for the player's deck
   * @param botDeck Array of card fullNames for the bot's deck
   * @param format Game format (default: STANDARD)
   * @returns The game ID
   */
  public async createAndJoinLocalGameWithDecks(
    playerDeck: string[],
    botDeck: string[],
    format?: Format
  ): Promise<number> {
    // Ensure cards are registered
    ensureCardManagerInitialized();

    // Create game settings
    const settings = createLocalGameSettings();
    if (format !== undefined) {
      settings.format = format;
    }

    // Set the bot's deck for the next game creation
    this.localTransport.setNextBotDeck(botDeck);

    // Create the game with player's deck
    const gameState = await (
      this.mainService.createGame(playerDeck, settings) as Observable<GameState>
    ).pipe(first()).toPromise();

    if (!gameState) {
      throw new Error('Failed to create local game');
    }

    const gameId = gameState.gameId;

    // Join the game (player is already added during creation in local mode)
    // The bot will join with its deck automatically

    return gameId;
  }

  /**
   * Create and join a local game with custom decks and a match end callback.
   * Used by the integration API for full lifecycle control.
   */
  public async createAndJoinLocalGameWithCallback(
    playerDeck: string[],
    botDeck: string[],
    onMatchEnd: (result: { winner: 'player' | 'bot' | 'draw'; reason: string }) => void,
    format?: Format
  ): Promise<number> {
    // Ensure cards are registered
    ensureCardManagerInitialized();

    // Create game settings
    const settings = createLocalGameSettings();
    if (format !== undefined) {
      settings.format = format;
    }

    // Set the bot's deck and callback for the next game creation
    this.localTransport.setNextBotDeck(botDeck);
    this.localTransport.onNextMatchEnd(onMatchEnd);

    // Create the game with player's deck
    const gameState = await (
      this.mainService.createGame(playerDeck, settings) as Observable<GameState>
    ).pipe(first()).toPromise();

    if (!gameState) {
      throw new Error('Failed to create local game');
    }

    return gameState.gameId;
  }
}
