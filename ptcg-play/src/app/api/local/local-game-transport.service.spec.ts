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

  // ============================================================
  // Core functionality tests
  // ============================================================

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

  // ============================================================
  // Message contract surface test
  // Verifies all gameplay messages are handled (not "unsupported")
  // This catches missing message handlers after rebase
  // ============================================================

  it('handles all gameplay messages without "unsupported" error', (done) => {
    service.emit('core:createGame', {
      deck: ['sv1-1', 'sv1-2']
    }).subscribe((created: any) => {
      const gameId = created.gameId;
      const messages = [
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
        if (index >= messages.length) {
          done();
          return;
        }

        const current = messages[index];
        service.emit(current.message, current.payload).subscribe({
          next: () => runCheck(index + 1),
          error: (error) => {
            // Errors are OK as long as they're not "unsupported message" errors
            expect(String(error.message)).not.toContain('does not yet handle');
            runCheck(index + 1);
          }
        });
      };

      runCheck(0);
    });
  });

  // ============================================================
  // Response shape tests (high-risk contracts)
  // These verify the local transport returns data matching what
  // consumers expect. Shape mismatches cause silent runtime bugs.
  // ============================================================

  it('core:createGame returns GameState with required fields', (done) => {
    service.emit<any, any>('core:createGame', {
      deck: ['sv1-1', 'sv1-2']
    }).subscribe((created) => {
      expect(created.gameId).toBeDefined();
      expect(typeof created.gameId).toBe('number');
      expect(created.stateData).toBeDefined();
      expect(typeof created.stateData).toBe('string');
      expect(created.clientIds).toBeDefined();
      expect(Array.isArray(created.clientIds)).toBe(true);
      expect(created.playerStats).toBeDefined();
      done();
    });
  });

  it('game:getStatus returns GameState with required fields', (done) => {
    service.emit<any, any>('core:createGame', {
      deck: ['sv1-1', 'sv1-2']
    }).subscribe((created) => {
      service.emit<number, any>('game:getStatus', created.gameId).subscribe((state) => {
        expect(state.gameId).toBe(created.gameId);
        expect(state.stateData).toBeDefined();
        expect(typeof state.stateData).toBe('string');
        expect(state.clientIds).toBeDefined();
        expect(state.playerStats).toBeDefined();
        done();
      });
    });
  });

  it('stateChange event includes stateData and playerStats', (done) => {
    service.emit<any, any>('core:createGame', {
      deck: ['sv1-1', 'sv1-2']
    }).subscribe((created) => {
      service.on(`game[${created.gameId}]:stateChange`, (event: any) => {
        expect(event.stateData).toBeDefined();
        expect(typeof event.stateData).toBe('string');
        expect(event.playerStats).toBeDefined();
        done();
      });

      service.emit('game:action:passTurn', { gameId: created.gameId }).subscribe();
    });
  });
});
