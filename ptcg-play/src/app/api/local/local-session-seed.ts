import { Rank } from 'ptcg-server';

import { environment } from '../../../environments/environment';
import { Session, UserInfoMap } from '../../shared/session/session.interface';

export function createLocalSessionSeed(users: UserInfoMap): Partial<Session> {
  return {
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
      ...users,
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
  };
}
