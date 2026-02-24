import { inject } from '@angular/core';
import { ActivatedRouteSnapshot, CanActivateFn, Router, RouterStateSnapshot, UrlTree } from '@angular/router';
import { Observable } from 'rxjs';

import { SessionService } from './shared/session/session.service';
import { TranslateService } from '@ngx-translate/core';
import { AlertService } from './shared/alert/alert.service';
import { LoginService } from './api/services/login.service';
import { Rank } from 'ptcg-server';
import { resolveTransportMode } from './api/transport-mode';
import { environment } from '../environments/environment';

export const canActivateGuard: CanActivateFn = (
  route: ActivatedRouteSnapshot,
  state: RouterStateSnapshot
): Observable<boolean | UrlTree> | Promise<boolean | UrlTree> | boolean | UrlTree => {
  const sessionService = inject(SessionService);
  const router = inject(Router);
  const alertService = inject(AlertService);
  const translate = inject(TranslateService);
  const loginService = inject(LoginService);

  const loggedUserId = sessionService.session.loggedUserId;
  const loggedUser = loggedUserId && sessionService.session.users[loggedUserId];
  const isLoggedIn = !!loggedUser;

  if (!isLoggedIn && resolveTransportMode() === 'local') {
    sessionService.set({
      authToken: 'local-mode',
      loggedUserId: 1,
      clientId: 1,
      config: {
        apiVersion: environment.apiVersion,
        defaultPageSize: 20,
        scansUrl: '',
        avatarsUrl: '',
        sleevesUrl: '',
        avatarFileSize: 10_000_000,
        avatarMinSize: 256,
        avatarMaxSize: 1024,
        replayFileSize: 10_000_000,
        refreshTokenInterval: environment.refreshTokenInterval,
        board3dWhitelist: []
      },
      users: {
        ...sessionService.session.users,
        1: {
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
        }
      }
    });
    return true;
  }

  if (isLoggedIn) {
    if (loggedUser!.roleId === 1) {
      alertService.toast(translate.instant('ERROR_ACCOUNT_BANNED'));
      sessionService.clear();
      loginService.logout();
      return router.createUrlTree(['/login'], { queryParams: { redirectUrl: state.url } });
    }
    return true;
  }
  return router.createUrlTree(['/login'], { queryParams: { redirectUrl: state.url } });
};
