import { Inject, NgModule } from '@angular/core';
import { BrowserModule } from '@angular/platform-browser';
import { HTTP_INTERCEPTORS, HttpClientModule } from '@angular/common/http';
import { filter, switchMap } from 'rxjs/operators';

import { ApiInterceptor } from './api.interceptor';
import { ApiService } from './api.service';
import { AvatarService } from './services/avatar.service';
import { CardsService } from './services/cards.service';
import { DeckService } from './services/deck.service';
import { FriendsService } from './services/friends.service';
import { GameService } from './services/game.service';
import { LoginService } from './services/login.service';
import { MainService } from './services/main.service';
import { MessageService } from './services/message.service';
import { ProfileService } from './services/profile.service';
import { RankingService } from './services/ranking.service';
import { ReplayService } from './services/replay.service';
import { ResetPasswordService } from './services/reset-password.service';
import { SleeveService } from './services/sleeve.service';
import { SharedModule } from '../shared/shared.module';
import { SocketService } from './socket.service';
import { SocketGameTransportAdapter } from './socket-game-transport.adapter';
import { LocalGameTransportService } from './local/local-game-transport.service';
import { GAME_TRANSPORT, GameTransport } from './game-transport';
import { resolveTransportMode } from './transport-mode';
import { CardsBaseService } from '../shared/cards/cards-base.service';
import { getLocalRuntimeCards } from './local/local-cards-bootstrap';
// Compile-time check that GameTransport interface stays in sync with SocketService
import './game-transport.sync-check';

@NgModule({
  imports: [
    BrowserModule,
    HttpClientModule,
    SharedModule,
  ],
  providers: [
    { provide: HTTP_INTERCEPTORS, useClass: ApiInterceptor, multi: true },
    ApiService,
    AvatarService,
    CardsService,
    DeckService,
    FriendsService,
    GameService,
    LoginService,
    MainService,
    MessageService,
    ProfileService,
    RankingService,
    ReplayService,
    ResetPasswordService,
    SleeveService,
    SocketService,
    SocketGameTransportAdapter,
    LocalGameTransportService,
    {
      provide: GAME_TRANSPORT,
      useFactory: (socketTransport: SocketGameTransportAdapter, localTransport: LocalGameTransportService): GameTransport => {
        const transportMode = resolveTransportMode();
        return transportMode === 'local' ? localTransport : socketTransport;
      },
      deps: [SocketGameTransportAdapter, LocalGameTransportService]
    }
  ]
})
export class ApiModule {
  constructor(
    mainService: MainService,
    messageService: MessageService,
    cardsBaseService: CardsBaseService,
    @Inject(GAME_TRANSPORT) transport: GameTransport
  ) {

    transport.connection
      .pipe(
        filter(connected => connected),
        switchMap(() => mainService.getCoreInfo())
      )
      .subscribe(coreInfo => {
        if (transport.mode === 'local' && cardsBaseService.getCards().length === 0) {
          cardsBaseService.setCards(getLocalRuntimeCards());
        }
        mainService.init(coreInfo);
        if (transport.mode === 'socket') {
          messageService.init();
        }
        transport.tryRejoinAfterConnect();
      });

  }
}
