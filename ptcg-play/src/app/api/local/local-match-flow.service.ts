import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { GameState } from 'ptcg-server';

import { MainService } from '../services/main.service';
import { GameService } from '../services/game.service';
import { createLocalGameSettings } from './local-game-settings';
import { getLocalStarterDeck } from './local-starter-deck';

@Injectable({
  providedIn: 'root'
})
export class LocalMatchFlowService {

  constructor(
    private mainService: MainService,
    private gameService: GameService
  ) {
  }

  public createLocalGame(): Observable<GameState> {
    return this.mainService.createGame(getLocalStarterDeck(), createLocalGameSettings()) as Observable<GameState>;
  }

  public playLocalGame(gameId: number): void {
    this.gameService.play(gameId, getLocalStarterDeck());
  }
}
