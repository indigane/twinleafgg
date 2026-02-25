import { Component, OnInit, HostListener, ElementRef, OnDestroy, Inject } from '@angular/core';

import { UserInfo } from 'ptcg-server';
import { Observable, interval } from 'rxjs';
import { Router, NavigationEnd } from '@angular/router';
import { UntilDestroy, untilDestroyed } from '@ngneat/until-destroy';
import { switchMap, filter, take } from 'rxjs/operators';

import { AlertService } from './shared/alert/alert.service';
import { LoginRememberService } from './login/login-remember.service';
import { LoginService } from './api/services/login.service';
import { SessionService } from './shared/session/session.service';
import { TranslateService } from '@ngx-translate/core';
import { environment } from '../environments/environment';
import { MatLegacyDialog as MatDialog } from '@angular/material/legacy-dialog';
import { MatLegacySnackBar as MatSnackBar } from '@angular/material/legacy-snack-bar';
import { ReconnectionDialogService } from './shared/services/reconnection-dialog.service';
import { resolveTransportMode, isEmbeddedMode } from './api/transport-mode';
import { GAME_TRANSPORT, GameTransport } from './api/game-transport';

@UntilDestroy()
@Component({
  selector: 'ptcg-app',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.scss']
})
export class AppComponent implements OnInit, OnDestroy {

  public isLoggedIn = false;
  public loggedUser: UserInfo | undefined;
  private authToken$: Observable<string>;
  public showToolbar = !isEmbeddedMode();
  private reconnectTimer: any;
  private reconnectSnackRef: any;
  private readonly isLocalMode = resolveTransportMode() === 'local';
  private readonly isEmbedded = isEmbeddedMode();

  constructor(
    private alertService: AlertService,
    private dialog: MatDialog,
    private elementRef: ElementRef<HTMLElement>,
    private loginService: LoginService,
    private loginRememberService: LoginRememberService,
    private router: Router,
    private sessionService: SessionService,
    private translate: TranslateService,
    private snackBar: MatSnackBar,
    private reconnectionDialogService: ReconnectionDialogService,
    @Inject(GAME_TRANSPORT) private gameTransport: GameTransport
  ) {
    this.authToken$ = this.sessionService.get(session => session.authToken);
    setTimeout(() => this.onResize());
    this.router.events.subscribe(event => {
      if (event instanceof NavigationEnd) {
        // Hide toolbar on maintenance page and in embedded mode
        this.showToolbar = !event.urlAfterRedirects.startsWith('/maintenance')
          && !event.urlAfterRedirects.startsWith('/embed')
          && !this.isEmbedded;
      }
    });
  }

  public ngOnInit() {
    // In embedded mode, redirect to /embed if not already there
    if (this.isEmbedded && !window.location.pathname.startsWith('/embed') && !window.location.pathname.startsWith('/table')) {
      this.router.navigate(['/embed']);
      return;
    }

    this.authToken$
      .pipe(untilDestroyed(this))
      .subscribe(authToken => {
        this.isLoggedIn = !!authToken;
        if (this.isLocalMode) {
          return;
        }
        if (this.isLoggedIn && !this.gameTransport.isEnabled) {
          this.gameTransport.enable(authToken);
        }
        if (!this.isLoggedIn && this.gameTransport.isEnabled) {
          this.gameTransport.disable();
        }
      });

    // The reconnection dialog service will handle connection status automatically
    // We still need to handle the case where reconnection completely fails
    if (!this.isLocalMode) {
      this.gameTransport.reconnectionEvents$.pipe(
        untilDestroyed(this)
      ).subscribe(event => {
        if (event.type === 'timeout' && this.isLoggedIn) {
          // If reconnection times out completely, log the user out
          this.dialog.closeAll();
          this.sessionService.clear();
          this.router.navigate(['/login']);
        }
      });
    }

    if (!this.isLocalMode) {
      interval(environment.refreshTokenInterval).pipe(
        untilDestroyed(this),
        filter(() => !!this.sessionService.session.authToken),
        switchMap(() => this.loginService.refreshToken())
      ).subscribe({
        next: response => {
          this.sessionService.session.authToken = response.token;
          if (this.loginRememberService.token) {
            this.loginRememberService.rememberToken(response.token);
          }
          this.gameTransport.updateAuthToken(response.token);
        }
      });
    }
  }

  @HostListener('window:resize', ['$event'])
  onResize() {
    const element = this.elementRef.nativeElement;
    const toolbarHeight = 64;
    const contentHeight = element.offsetHeight - toolbarHeight;
    const cardAspectRatio = 1.37;
    const padding = 16;
    const cardHeight = (contentHeight - (padding * 5)) / 7;
    let cardSize = Math.floor(cardHeight / cardAspectRatio);
    cardSize = Math.min(Math.max(cardSize, 60), 60);
    element.style.setProperty('--card-size', cardSize + 'px');
  }

  ngOnDestroy() {
    if (!this.isLocalMode) {
      this.gameTransport.disable();
    }
    this.reconnectionDialogService.destroy();
  }
}
