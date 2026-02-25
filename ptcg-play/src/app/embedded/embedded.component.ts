/**
 * Embedded Mode Component
 *
 * Minimal UI for iframe-embedded simulator.
 * Shows a loading/waiting state until startMatch message is received.
 */

import { Component, OnInit, OnDestroy } from '@angular/core';
import { IntegrationBridgeService } from '../api/local/integration/integration-bridge.service';

@Component({
  selector: 'ptcg-embedded',
  templateUrl: './embedded.component.html',
  styleUrls: ['./embedded.component.scss']
})
export class EmbeddedComponent implements OnInit, OnDestroy {
  public status: 'initializing' | 'ready' | 'starting' | 'error' = 'initializing';
  public errorMessage?: string;

  constructor(
    private integrationBridge: IntegrationBridgeService
  ) {}

  ngOnInit(): void {
    // Initialize the integration bridge
    this.integrationBridge.initialize({
      version: '1.0.0'
    });

    this.status = 'ready';

    // The bridge will handle navigation to /table/:gameId when startMatch is received
    // and will send matchStarted/matchEnded events to the parent window
  }

  ngOnDestroy(): void {
    // Bridge cleanup handled by Angular DI
  }
}
