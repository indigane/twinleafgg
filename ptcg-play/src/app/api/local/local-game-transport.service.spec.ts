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
      expect(info.clients).toEqual([]);
      expect(info.users).toEqual([]);
      expect(info.games).toEqual([]);
      done();
    });
  });

  it('errors for unsupported messages', (done) => {
    service.emit('game:join', 1).subscribe({
      next: () => fail('expected unsupported-message error'),
      error: (error) => {
        expect(String(error.message)).toContain('does not yet handle');
        done();
      }
    });
  });
});
