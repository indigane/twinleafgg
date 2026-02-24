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

  it('supports canUndo/undo after local action', (done) => {
    service.emit('core:createGame', {
      deck: ['sv1-1', 'sv1-2']
    }).subscribe((created: any) => {
      service.emit('game:action:passTurn', { gameId: created.gameId }).subscribe({
        next: () => {
          service.emit('game:canUndo', { gameId: created.gameId }).subscribe((status: any) => {
            expect(status.canUndo).toBeTrue();

            service.emit('game:action:undo', { gameId: created.gameId }).subscribe({
              next: () => done(),
              error: (error) => {
                fail(error);
                done();
              }
            });
          });
        },
        error: (error) => {
          fail(error);
          done();
        }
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
              expect(String(error.message)).toContain('not found');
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
        expect(String(error.message)).toContain('does not yet handle');
        done();
      }
    });
  });
});
