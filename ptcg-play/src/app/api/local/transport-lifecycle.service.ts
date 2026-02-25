import { Inject, Injectable, OnDestroy } from '@angular/core';
import { Router } from '@angular/router';
import { MatLegacyDialog as MatDialog } from '@angular/material/legacy-dialog';
import { Observable, Subject, Subscription, interval } from 'rxjs';
import { filter, switchMap, takeUntil } from 'rxjs/operators';

import { GAME_TRANSPORT, GameTransport } from '../game-transport';
import { resolveTransportMode } from '../transport-mode';
import { SessionService } from '../../shared/session/session.service';
import { LoginService } from '../services/login.service';
import { LoginRememberService } from '../../login/login-remember.service';
import { environment } from '../../../environments/environment';

/**
 * TransportLifecycleService
 *
 * Handles transport-layer lifecycle concerns (enable/disable/token refresh/reconnection)
 * in a centralized location. This reduces inline `if (isLocalMode)` conditionals in
 * app.component.ts, making the codebase more rebase-friendly.
 *
 * REBASE GUARD: If upstream adds new socket lifecycle logic to app.component.ts,
 * it should be moved here instead. This service is the single place where
 * transport-mode branching occurs for lifecycle concerns.
 */
@Injectable({ providedIn: 'root' })
export class TransportLifecycleService implements OnDestroy {

  private readonly isLocalMode = resolveTransportMode() === 'local';
  private readonly destroy$ = new Subject<void>();
  private subscriptions: Subscription[] = [];

  constructor(
    @Inject(GAME_TRANSPORT) private gameTransport: GameTransport,
    private sessionService: SessionService,
    private loginService: LoginService,
    private loginRememberService: LoginRememberService,
    private dialog: MatDialog,
    private router: Router
  ) {}

  /**
   * Initialize transport lifecycle handling.
   * Should be called once from app.component.ngOnInit().
   *
   * @param authToken$ Observable of auth token changes
   * @param isLoggedInFn Function to check current logged-in state
   */
  init(authToken$: Observable<string>, isLoggedInFn: () => boolean): void {
    // Handle auth token changes -> enable/disable transport
    this.subscriptions.push(
      authToken$.pipe(
        takeUntil(this.destroy$)
      ).subscribe(authToken => {
        if (this.isLocalMode) {
          // Local mode doesn't need transport lifecycle management
          return;
        }
        const isLoggedIn = !!authToken;
        if (isLoggedIn && !this.gameTransport.isEnabled) {
          this.gameTransport.enable(authToken);
        }
        if (!isLoggedIn && this.gameTransport.isEnabled) {
          this.gameTransport.disable();
        }
      })
    );

    // Handle reconnection timeout -> log user out
    if (!this.isLocalMode) {
      this.subscriptions.push(
        this.gameTransport.reconnectionEvents$.pipe(
          takeUntil(this.destroy$)
        ).subscribe(event => {
          if (event.type === 'timeout' && isLoggedInFn()) {
            this.dialog.closeAll();
            this.sessionService.clear();
            this.router.navigate(['/login']);
          }
        })
      );
    }

    // Handle periodic token refresh
    if (!this.isLocalMode) {
      this.subscriptions.push(
        interval(environment.refreshTokenInterval).pipe(
          takeUntil(this.destroy$),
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
        })
      );
    }
  }

  /**
   * Clean up transport on app destroy.
   * Should be called from app.component.ngOnDestroy().
   */
  shutdown(): void {
    if (!this.isLocalMode) {
      this.gameTransport.disable();
    }
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
    this.subscriptions.forEach(s => s.unsubscribe());
  }
}
