import { environment } from '../../environments/environment';

const TRANSPORT_MODE_STORAGE_KEY = 'ptcg_transport_mode';

export type RuntimeTransportMode = 'socket' | 'local';

export function resolveTransportMode(): RuntimeTransportMode {
  const envMode = (environment as { transportMode?: RuntimeTransportMode }).transportMode;
  if (envMode === 'socket' || envMode === 'local') {
    return envMode;
  }

  try {
    if (typeof window !== 'undefined') {
      const queryMode = new URLSearchParams(window.location.search).get('transport');
      if (queryMode === 'socket' || queryMode === 'local') {
        return queryMode;
      }

      const storedMode = window.localStorage.getItem(TRANSPORT_MODE_STORAGE_KEY);
      if (storedMode === 'socket' || storedMode === 'local') {
        return storedMode;
      }
    }
  } catch {
    // Ignore non-browser environments.
  }

  return 'socket';
}
