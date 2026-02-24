import { Rank, UserInfo } from 'ptcg-server';

export const LOCAL_PLAYER_ID = 1;
export const LOCAL_OPPONENT_ID = 2;

export const LOCAL_PLAYER_NAME = 'Local Player';
export const LOCAL_PLAYER_EMAIL = 'local-player@twinleaf.gg';

export function createLocalPlayerUserInfo(): UserInfo {
  return {
    connected: true,
    userId: LOCAL_PLAYER_ID,
    name: LOCAL_PLAYER_NAME,
    email: LOCAL_PLAYER_EMAIL,
    registered: 1,
    lastSeen: Math.floor(Date.now() / 1000),
    ranking: 1000,
    rank: Rank.POKE,
    lastRankingChange: 0,
    avatarFile: '',
    roleId: 4
  };
}
