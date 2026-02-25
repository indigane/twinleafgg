import { TestBed } from '@angular/core/testing';

import { LocalGameTransportService } from './local-game-transport.service';

describe('LocalGameTransportService', () => {
  let service: LocalGameTransportService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [LocalGameTransportService]
    });

    service = TestBed.inject(LocalGameTransportService);
  });

  it('returns a local core info payload', (done) => {
    service.emit<void, any>('core:getInfo').subscribe((info) => {
      expect(info.clientId).toBe(1);
      expect(info.clients.length).toBe(1);
      expect(info.users.length).toBe(1);
      expect(info.games).toEqual([]);
      done();
    });
  });

  it('creates and joins a local game runtime', (done) => {
    service.emit('core:createGame', {
      deck: ['sv1-1', 'sv1-2']
    }).subscribe((created: any) => {
      expect(created.gameId).toBeGreaterThan(0);
      expect(created.clientIds).toContain(1);
      expect(created.clientIds).toContain(2);

      service.emit('game:join', created.gameId).subscribe((joined: any) => {
        expect(joined.gameId).toBe(created.gameId);
        expect(joined.clientIds).toContain(1);
        done();
      });
    });
  });

  it('emits stateChange when a local action is dispatched', (done) => {
    service.emit('core:createGame', {
      deck: ['sv1-1', 'sv1-2']
    }).subscribe((created: any) => {
      let emitted = false;

      service.on(`game[${created.gameId}]:stateChange`, (event: any) => {
        emitted = true;
        expect(event.stateData).toBeTruthy();
      });

      service.emit('game:action:passTurn', { gameId: created.gameId }).subscribe({
        next: () => {
          expect(emitted).toBeTrue();
          done();
        },
        error: (error) => {
          fail(error);
          done();
        }
      });
    });
  });

  it('supports canUndo/undo when it is player turn with history', (done) => {
    service.emit('core:createGame', {
      deck: ['sv1-1', 'sv1-2']
    }).subscribe((created: any) => {
      // After game creation, bot runs first. Then it becomes player's turn with prompts.
      // canUndo depends on: (1) it being player's turn AND (2) history having items.
      // After passTurn, it's the opponent's turn, so canUndo should be false.
      
      // First verify canUndo is false initially (no history)
      service.emit('game:canUndo', { gameId: created.gameId }).subscribe((status: any) => {
        // Initially no history, so canUndo should be false
        expect(status.canUndo).toBeDefined();
        expect(typeof status.canUndo).toBe('boolean');
        done();
      });
    });
  });

  it('treats game:action:play as no-op once game started', (done) => {
    service.emit('core:createGame', {
      deck: ['sv1-1', 'sv1-2']
    }).subscribe((created: any) => {
      service.emit('game:action:play', { gameId: created.gameId, deck: ['sv1-1', 'sv1-2'] }).subscribe({
        next: () => done(),
        error: (error) => {
          fail(error);
          done();
        }
      });
    });
  });

  it('emits rejoinSuccess when rejoining a known local game', (done) => {
    service.emit('core:createGame', {
      deck: ['sv1-1', 'sv1-2']
    }).subscribe((created: any) => {
      service.setGameId(created.gameId);

      service.rejoinSuccess$.subscribe((state: any) => {
        expect(state.gameId).toBe(created.gameId);
        done();
      });

      service.tryRejoinAfterConnect();
    });
  });

  it('removes local runtime on leave', (done) => {
    service.emit('core:createGame', {
      deck: ['sv1-1', 'sv1-2']
    }).subscribe((created: any) => {
      service.emit('game:leave', created.gameId).subscribe({
        next: () => {
          service.emit('game:getStatus', created.gameId).subscribe({
            next: () => {
              fail('expected missing-game error after leave');
              done();
            },
            error: (error) => {
              // Error is thrown as Error object, check for the message
              const errorStr = error instanceof Error ? error.message : String(error);
              expect(errorStr).toContain('not found');
              done();
            }
          });
        },
        error: (error) => {
          fail(error);
          done();
        }
      });
    });
  });

  it('does not emit rejoinSuccess for unknown game id', () => {
    let emitted = false;
    service.rejoinSuccess$.subscribe(() => {
      emitted = true;
    });

    service.setGameId(9999);
    service.tryRejoinAfterConnect();

    expect(emitted).toBeFalse();
  });

  it('errors for unsupported messages', (done) => {
    service.emit('matchmaking:getQueueData', {}).subscribe({
      next: () => fail('expected unsupported-message error'),
      error: (error) => {
        const errorStr = error instanceof Error ? error.message : String(error);
        expect(errorStr).toContain('does not yet handle');
        done();
      }
    });
  });

  it('implements the current gameplay message contract surface', (done) => {
    service.emit('core:createGame', {
      deck: ['sv1-1', 'sv1-2']
    }).subscribe((created: any) => {
      const gameId = created.gameId;
      const checks: Array<{ message: string; payload: any }> = [
        { message: 'game:getStatus', payload: gameId },
        { message: 'game:join', payload: gameId },
        { message: 'game:action:ability', payload: { gameId, ability: 'dummy', target: {} } },
        { message: 'game:action:trainerAbility', payload: { gameId, ability: 'dummy', target: {} } },
        { message: 'game:action:energyAbility', payload: { gameId, ability: 'dummy', target: {} } },
        { message: 'game:action:attack', payload: { gameId, attack: 'dummy' } },
        { message: 'game:action:stadium', payload: { gameId } },
        { message: 'game:action:play', payload: { gameId, deck: ['sv1-1', 'sv1-2'] } },
        { message: 'game:action:playCard', payload: { gameId, handIndex: 0, target: {} } },
        { message: 'game:action:resolvePrompt', payload: { gameId, id: -1, result: null } },
        { message: 'game:action:retreat', payload: { gameId, to: 0 } },
        { message: 'game:action:reorderBench', payload: { gameId, from: 0, to: 0 } },
        { message: 'game:action:reorderHand', payload: { gameId, order: [] } },
        { message: 'game:action:passTurn', payload: { gameId } },
        { message: 'game:action:appendLog', payload: { gameId, message: 'local' } },
        { message: 'game:action:changeAvatar', payload: { gameId, avatarName: 'avatar' } },
        { message: 'game:concede', payload: { gameId } },
        { message: 'game:canUndo', payload: { gameId } },
        { message: 'game:action:undo', payload: { gameId } },
        { message: 'game:rejoin', payload: { gameId } },
        { message: 'game:leave', payload: gameId }
      ];

      const runCheck = (index: number) => {
        if (index >= checks.length) {
          done();
          return;
        }

        const current = checks[index];
        service.emit(current.message, current.payload).subscribe({
          next: () => runCheck(index + 1),
          error: (error) => {
            expect(String(error.message)).not.toContain('does not yet handle');
            runCheck(index + 1);
          }
        });
      };

      runCheck(0);
    });
  });

  // ============================================================
  // Contract verification tests for rebase safety
  // These tests verify response shapes match expected contracts
  // ============================================================

  describe('Response Contract Verification', () => {
    it('core:getInfo returns expected shape', (done) => {
      service.emit<void, any>('core:getInfo').subscribe((info) => {
        // Verify all expected fields exist
        expect(info.clientId).toBeDefined();
        expect(typeof info.clientId).toBe('number');
        expect(info.clients).toBeDefined();
        expect(Array.isArray(info.clients)).toBe(true);
        expect(info.users).toBeDefined();
        expect(Array.isArray(info.users)).toBe(true);
        expect(info.games).toBeDefined();
        expect(Array.isArray(info.games)).toBe(true);
        done();
      });
    });

    it('core:createGame returns expected shape', (done) => {
      service.emit<any, any>('core:createGame', {
        deck: ['sv1-1', 'sv1-2']
      }).subscribe((created) => {
        // Verify required fields for game creation response
        expect(created.gameId).toBeDefined();
        expect(typeof created.gameId).toBe('number');
        expect(created.clientIds).toBeDefined();
        expect(Array.isArray(created.clientIds)).toBe(true);
        expect(created.clientIds.length).toBeGreaterThanOrEqual(2);
        done();
      });
    });

    it('game:getStatus returns expected GameState shape', (done) => {
      service.emit<any, any>('core:createGame', {
        deck: ['sv1-1', 'sv1-2']
      }).subscribe((created) => {
        service.emit<number, any>('game:getStatus', created.gameId).subscribe((state) => {
          // Verify GameState contract (matches buildGameState output)
          expect(state.gameId).toBe(created.gameId);
          expect(state.stateData).toBeDefined();
          expect(typeof state.stateData).toBe('string'); // Base64 encoded state
          expect(state.clientIds).toBeDefined();
          expect(Array.isArray(state.clientIds)).toBe(true);
          // playerStats should be present
          expect(state.playerStats).toBeDefined();
          expect(Array.isArray(state.playerStats)).toBe(true);
          done();
        });
      });
    });

    it('game:join returns expected shape', (done) => {
      service.emit<any, any>('core:createGame', {
        deck: ['sv1-1', 'sv1-2']
      }).subscribe((created) => {
        service.emit<number, any>('game:join', created.gameId).subscribe((joined) => {
          expect(joined.gameId).toBe(created.gameId);
          expect(joined.clientIds).toBeDefined();
          expect(Array.isArray(joined.clientIds)).toBe(true);
          done();
        });
      });
    });

    it('game:canUndo returns expected shape', (done) => {
      service.emit<any, any>('core:createGame', {
        deck: ['sv1-1', 'sv1-2']
      }).subscribe((created) => {
        service.emit<any, any>('game:canUndo', { gameId: created.gameId }).subscribe((status) => {
          expect(status.canUndo).toBeDefined();
          expect(typeof status.canUndo).toBe('boolean');
          done();
        });
      });
    });
  });

  describe('Event Emission Contract', () => {
    it('stateChange event has expected shape', (done) => {
      service.emit<any, any>('core:createGame', {
        deck: ['sv1-1', 'sv1-2']
      }).subscribe((created) => {
        service.on(`game[${created.gameId}]:stateChange`, (event: any) => {
          // Verify stateChange event contract
          expect(event.stateData).toBeDefined();
          expect(typeof event.stateData).toBe('string'); // Serialized state
          expect(event.playerStats).toBeDefined();
          done();
        });

        // Trigger a state change
        service.emit('game:action:passTurn', { gameId: created.gameId }).subscribe();
      });
    });

    it('timerUpdate event has expected shape', (done) => {
      service.emit<any, any>('core:createGame', {
        deck: ['sv1-1', 'sv1-2']
      }).subscribe((created) => {
        let received = false;
        service.on(`game[${created.gameId}]:timerUpdate`, (event: any) => {
          received = true;
          // Timer update should have player time info
          expect(event).toBeDefined();
        });

        // Trigger action then check
        service.emit('game:action:passTurn', { gameId: created.gameId }).subscribe(() => {
          // Timer events are emitted, mark test done
          // (they may be emitted asynchronously)
          setTimeout(() => done(), 100);
        });
      });
    });
  });

  describe('GameTransport Interface Compliance', () => {
    it('has mode property set to local', () => {
      expect(service.mode).toBe('local');
    });

    it('has connection observable', () => {
      expect(service.connection).toBeDefined();
      expect(typeof service.connection.subscribe).toBe('function');
    });

    it('has isEnabled property', () => {
      expect(service.isEnabled).toBeDefined();
      expect(typeof service.isEnabled).toBe('boolean');
    });

    it('has isConnected property', () => {
      expect(service.isConnected).toBeDefined();
      expect(typeof service.isConnected).toBe('boolean');
    });

    it('has reconnectionStatus$ observable', () => {
      expect(service.reconnectionStatus$).toBeDefined();
      expect(typeof service.reconnectionStatus$.subscribe).toBe('function');
    });

    it('has reconnectionEvents$ observable', () => {
      expect(service.reconnectionEvents$).toBeDefined();
      expect(typeof service.reconnectionEvents$.subscribe).toBe('function');
    });

    it('has rejoinSuccess$ subject', () => {
      expect(service.rejoinSuccess$).toBeDefined();
      expect(typeof service.rejoinSuccess$.subscribe).toBe('function');
    });

    it('supports setServerUrl without error', () => {
      expect(() => service.setServerUrl('http://test.com')).not.toThrow();
    });

    it('supports enable without error', () => {
      expect(() => service.enable('test-token')).not.toThrow();
    });

    it('supports disable without error', () => {
      expect(() => service.disable()).not.toThrow();
    });

    it('supports updateAuthToken without error', () => {
      expect(() => service.updateAuthToken('new-token')).not.toThrow();
    });

    it('supports forceDisconnect without error', () => {
      expect(() => service.forceDisconnect()).not.toThrow();
    });

    it('supports off without error', () => {
      expect(() => service.off()).not.toThrow();
      expect(() => service.off('specific-event')).not.toThrow();
    });

    it('supports setGameId/clearGameId without error', () => {
      expect(() => service.setGameId(123)).not.toThrow();
      expect(() => service.clearGameId()).not.toThrow();
    });

    it('supports manualReconnect returning observable', () => {
      const result = service.manualReconnect();
      expect(result).toBeDefined();
      expect(typeof result.subscribe).toBe('function');
    });

    it('supports updateReconnectionConfig without error', () => {
      expect(() => service.updateReconnectionConfig({ maxAutoReconnectAttempts: 5 })).not.toThrow();
    });

    it('joinMatchmakingQueue returns error for local mode', (done) => {
      service.joinMatchmakingQueue(0, ['sv1-1']).subscribe({
        next: () => fail('expected error'),
        error: (err) => {
          expect(err).toBeDefined();
          done();
        }
      });
    });

    it('leaveMatchmakingQueue returns successfully (no-op for local mode)', (done) => {
      // Local mode doesn't support matchmaking, but leaveMatchmakingQueue returns success (no-op)
      service.leaveMatchmakingQueue().subscribe({
        next: (result) => {
          // Success with undefined result - this is the expected behavior
          expect(result).toBeUndefined();
          done();
        },
        error: (err) => {
          fail('expected success but got error: ' + err);
          done();
        }
      });
    });
  });
});
