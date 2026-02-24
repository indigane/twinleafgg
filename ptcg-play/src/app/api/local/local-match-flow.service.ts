import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';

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

  public createLocalGame(): Observable<any> {
    return this.mainService.createGame(getLocalStarterDeck(), createLocalGameSettings());
  }

  public playLocalGame(gameId: number): void {
    this.gameService.play(gameId, getLocalStarterDeck());
  }
}
