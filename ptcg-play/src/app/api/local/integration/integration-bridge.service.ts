/**
 * Integration Bridge Service
 *
 * Handles postMessage communication between the simulator (iframe) and
 * the outer project (parent window).
 */

import { Injectable, NgZone, OnDestroy } from '@angular/core';
import { Router } from '@angular/router';
import { Subject } from 'rxjs';
import { Format } from 'ptcg-server';
import {
  CardCatalogMessage,
  DeckConfig,
  DeckValidationMessage,
  InboundMessage,
  MatchEndedMessage,
  MatchErrorCode,
  MatchErrorMessage,
  MatchResult,
  MatchEndReason,
  MatchSettings,
  MatchStartedMessage,
  OutboundMessage,
  ReadyMessage,
} from './integration-types';
import { CardCatalogService } from './card-catalog.service';
import { LocalMatchFlowService } from '../local-match-flow.service';
import { CardsBaseService } from '../../../shared/cards/cards-base.service';

/**
 * Configuration for the integration bridge.
 */
export interface IntegrationConfig {
  /** Allowed origins for postMessage (default: '*' - all origins) */
  allowedOrigins?: string[];
  /** Simulator version string */
  version?: string;
}

const DEFAULT_CONFIG: IntegrationConfig = {
  allowedOrigins: ['*'],
  version: '1.0.0',
};

@Injectable({ providedIn: 'root' })
export class IntegrationBridgeService implements OnDestroy {
  private config: IntegrationConfig = DEFAULT_CONFIG;
  private messageHandler: ((event: MessageEvent) => void) | null = null;
  private currentMatchId: string | null = null;
  private isEmbedded = false;

  /** Observable for match end events (for internal use) */
  private matchEnded$ = new Subject<{ matchId: string; result: MatchResult; reason: MatchEndReason }>();

  constructor(
    private ngZone: NgZone,
    private router: Router,
    private cardCatalogService: CardCatalogService,
    private localMatchFlowService: LocalMatchFlowService,
    private cardsBaseService: CardsBaseService
  ) {}

  /**
   * Initialize the integration bridge.
   * Call this when running in embedded (iframe) mode.
   */
  initialize(config?: Partial<IntegrationConfig>): void {
    if (this.messageHandler) {
      // Already initialized
      return;
    }

    this.config = { ...DEFAULT_CONFIG, ...config };
    this.isEmbedded = this.detectEmbedded();

    // Set up message listener
    this.messageHandler = (event: MessageEvent) => {
      this.ngZone.run(() => this.handleMessage(event));
    };
    window.addEventListener('message', this.messageHandler);

    // Send ready message to parent
    this.sendReady();
  }

  /**
   * Check if running in embedded mode (iframe).
   */
  isEmbeddedMode(): boolean {
    return this.isEmbedded;
  }

  /**
   * Report that a match has ended.
   * Called by the game runtime when the match concludes.
   */
  reportMatchEnded(result: MatchResult, reason: MatchEndReason): void {
    if (!this.currentMatchId) {
      return;
    }

    const matchId = this.currentMatchId;
    this.currentMatchId = null;

    this.matchEnded$.next({ matchId, result, reason });

    this.sendMessage({
      type: 'matchEnded',
      payload: {
        matchId,
        result,
        reason,
      },
    });
  }

  /**
   * Report a match error.
   */
  reportMatchError(error: string, code: MatchErrorCode): void {
    this.sendMessage({
      type: 'matchError',
      payload: {
        matchId: this.currentMatchId || undefined,
        error,
        code,
      },
    });

    this.currentMatchId = null;
  }

  /**
   * Clean up resources.
   */
  ngOnDestroy(): void {
    if (this.messageHandler) {
      window.removeEventListener('message', this.messageHandler);
      this.messageHandler = null;
    }
    this.matchEnded$.complete();
  }

  private detectEmbedded(): boolean {
    try {
      return window.self !== window.top;
    } catch {
      // If we can't access window.top due to cross-origin restrictions,
      // we're definitely in an iframe
      return true;
    }
  }

  private handleMessage(event: MessageEvent): void {
    // Validate origin if configured
    if (!this.isOriginAllowed(event.origin)) {
      console.warn('[IntegrationBridge] Message from disallowed origin:', event.origin);
      return;
    }

    // Validate message structure
    const message = event.data;
    if (!message || typeof message.type !== 'string') {
      return;
    }

    this.processMessage(message as InboundMessage);
  }

  private isOriginAllowed(origin: string): boolean {
    if (!this.config.allowedOrigins || this.config.allowedOrigins.length === 0) {
      return true;
    }
    if (this.config.allowedOrigins.includes('*')) {
      return true;
    }
    return this.config.allowedOrigins.includes(origin);
  }

  private processMessage(message: InboundMessage): void {
    switch (message.type) {
      case 'getCardCatalog':
        this.handleGetCardCatalog(message.payload?.filter);
        break;

      case 'validateDeck':
        this.handleValidateDeck(
          message.payload.cards,
          message.payload.format
        );
        break;

      case 'startMatch':
        this.handleStartMatch(
          message.payload.playerDeck,
          message.payload.botDeck,
          message.payload.settings
        );
        break;

      case 'setCardImagesUrl':
        this.handleSetCardImagesUrl(message.payload.url);
        break;

      default:
        console.warn('[IntegrationBridge] Unknown message type:', (message as any).type);
    }
  }

  private handleGetCardCatalog(filter?: { sets?: string[]; superTypes?: any[]; format?: Format }): void {
    const cards = this.cardCatalogService.getCards(filter);
    const sets = this.cardCatalogService.getSets();

    this.sendMessage({
      type: 'cardCatalog',
      payload: { sets, cards },
    });
  }

  private handleValidateDeck(cards: string[], format?: Format): void {
    const result = this.cardCatalogService.validateDeck(cards, format);

    this.sendMessage({
      type: 'deckValidation',
      payload: result,
    });
  }

  private handleSetCardImagesUrl(jsonUrl: string): void {
    if (!jsonUrl || typeof jsonUrl !== 'string') {
      this.sendMessage({
        type: 'cardImagesError',
        payload: { error: 'Invalid JSON URL' },
      });
      return;
    }

    // Also save the URL itself to localStorage so it can be re-fetched on reload
    localStorage.setItem('customCardImagesUrl', jsonUrl);

    this.cardsBaseService.setScanUrl(jsonUrl).subscribe({
      next: () => {
        this.sendMessage({
          type: 'cardImagesSet',
          payload: { success: true },
        });
      },
      error: (err) => {
        this.sendMessage({
          type: 'cardImagesError',
          payload: { error: err?.message || 'Failed to fetch card images JSON' },
        });
      },
    });
  }

  private async handleStartMatch(
    playerDeck: DeckConfig,
    botDeck: DeckConfig,
    settings?: MatchSettings
  ): Promise<void> {
    try {
      // Validate decks exist
      if (!playerDeck?.cards || !Array.isArray(playerDeck.cards)) {
        this.reportMatchError('Invalid player deck configuration', 'INVALID_DECK');
        return;
      }

      if (!botDeck?.cards || !Array.isArray(botDeck.cards)) {
        this.reportMatchError('Invalid bot deck configuration', 'INVALID_DECK');
        return;
      }

      // Create the match
      const matchId = this.generateMatchId();
      this.currentMatchId = matchId;

      // Set up match end callback
      const onMatchEnd = (result: { winner: 'player' | 'bot' | 'draw'; reason: string }) => {
        const matchResult: MatchResult = result.winner === 'player' ? 'win' :
                                         result.winner === 'bot' ? 'loss' : 'draw';

        // Map internal reason to API reason
        let reason: MatchEndReason;
        switch (result.reason) {
          case 'prizes': reason = 'prizes'; break;
          case 'knockout': reason = 'knockout'; break;
          case 'deckout': reason = 'deckout'; break;
          case 'opponent_concede': reason = 'concede'; break;
          case 'player_concede': reason = 'player_concede'; break;
          default: reason = 'knockout'; // Default to knockout
        }

        this.reportMatchEnded(matchResult, reason);
      };

      // Start the local game with the provided decks and callback
      const gameId = await this.localMatchFlowService.createAndJoinLocalGameWithCallback(
        playerDeck.cards,
        botDeck.cards,
        onMatchEnd,
        settings?.format
      );

      // Navigate to the game table, preserving query params (e.g., ?transport=local)
      await this.router.navigate(['/table', gameId], { queryParamsHandling: 'preserve' });

      // Notify parent that match has started
      this.sendMessage({
        type: 'matchStarted',
        payload: { matchId },
      });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      this.reportMatchError(errorMessage, 'GAME_STATE_ERROR');
    }
  }

  private sendReady(): void {
    this.sendMessage({
      type: 'ready',
      payload: {
        version: this.config.version || '1.0.0',
      },
    });
  }

  private sendMessage(message: OutboundMessage): void {
    if (!window.parent || window.parent === window) {
      // Not in an iframe, log for debugging
      console.log('[IntegrationBridge] Would send message:', message);
      return;
    }

    // Send to parent window
    // In production, you'd want to specify a specific targetOrigin
    window.parent.postMessage(message, '*');
  }

  private generateMatchId(): string {
    return `match_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}
