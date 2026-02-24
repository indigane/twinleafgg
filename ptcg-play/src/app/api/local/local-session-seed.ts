import { environment } from '../../../environments/environment';
import { Session, UserInfoMap } from '../../shared/session/session.interface';
import { createLocalPlayerUserInfo, LOCAL_PLAYER_ID } from './local-player-profile';

export function createLocalSessionSeed(users: UserInfoMap): Partial<Session> {
  return {
    authToken: 'local-mode',
    loggedUserId: LOCAL_PLAYER_ID,
    clientId: LOCAL_PLAYER_ID,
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
      [LOCAL_PLAYER_ID]: createLocalPlayerUserInfo()
    }
  };
}
