import { NgModule } from '@angular/core';
import { BrowserModule } from '@angular/platform-browser';
import { HTTP_INTERCEPTORS, HttpClientModule } from '@angular/common/http';
import { filter, switchMap } from 'rxjs/operators';

import { AbstractSocketService } from './abstract-socket.service';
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
import { OfflineSocketService } from './offline-socket.service';
import { ProfileService } from './services/profile.service';
import { RankingService } from './services/ranking.service';
import { ReplayService } from './services/replay.service';
import { ResetPasswordService } from './services/reset-password.service';
import { SharedModule } from '../shared/shared.module';
import { SocketService } from './socket.service';
import { environment } from '../../environments/environment';

export function socketServiceFactory(): AbstractSocketService {
  if (environment.offline) {
    return new OfflineSocketService();
  }
  return new SocketService();
}

@NgModule({
  imports: [
    BrowserModule,
    HttpClientModule,
    SharedModule,
  ],
  providers: [
    { provide: HTTP_INTERCEPTORS, useClass: ApiInterceptor, multi: true },
    { provide: AbstractSocketService, useFactory: socketServiceFactory },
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
    // We need to provide SocketService, because it's used by other services
    // and they expect a concrete type.
    // TODO: refactor other services to use AbstractSocketService
    { provide: SocketService, useExisting: AbstractSocketService },
    { provide: OfflineSocketService, useExisting: AbstractSocketService },
  ]
})
export class ApiModule {
  constructor(
    mainService: MainService,
    messageService: MessageService,
    socketService: AbstractSocketService
  ) {

    if (socketService instanceof OfflineSocketService) {
      mainService.init({
        serverVersion: 'offline',
        setNames: [],
      });
      messageService.init();
    } else {
      socketService.connection
        .pipe(
          filter(connected => connected),
          switchMap(() => mainService.getCoreInfo())
        )
        .subscribe(coreInfo => {
          mainService.init(coreInfo);
          messageService.init();
        });
    }

  }
}
