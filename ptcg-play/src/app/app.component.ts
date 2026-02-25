import { Component, OnInit, HostListener, ElementRef, OnDestroy } from '@angular/core';

import { UserInfo } from 'ptcg-server';
import { Observable } from 'rxjs';
import { Router, NavigationEnd } from '@angular/router';
import { UntilDestroy, untilDestroyed } from '@ngneat/until-destroy';

import { AlertService } from './shared/alert/alert.service';
import { SessionService } from './shared/session/session.service';
import { TranslateService } from '@ngx-translate/core';
import { ReconnectionDialogService } from './shared/services/reconnection-dialog.service';
import { isEmbeddedMode } from './api/transport-mode';
import { TransportLifecycleService } from './api/local/transport-lifecycle.service';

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
  private readonly isEmbedded = isEmbeddedMode();

  constructor(
    private alertService: AlertService,
    private elementRef: ElementRef<HTMLElement>,
    private router: Router,
    private sessionService: SessionService,
    private translate: TranslateService,
    private reconnectionDialogService: ReconnectionDialogService,
    private transportLifecycleService: TransportLifecycleService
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

    // Track logged-in state for UI
    this.authToken$
      .pipe(untilDestroyed(this))
      .subscribe(authToken => {
        this.isLoggedIn = !!authToken;
      });

    // Delegate transport lifecycle management to dedicated service
    // This handles: enable/disable on auth changes, reconnection timeout, token refresh
    this.transportLifecycleService.init(this.authToken$, () => this.isLoggedIn);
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
    this.transportLifecycleService.shutdown();
    this.reconnectionDialogService.destroy();
  }
}
