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

/**
 * Check if the app should run in embedded (iframe) mode.
 *
 * Detection order:
 * 1. Query param: ?mode=embedded
 * 2. Iframe detection: window.self !== window.top
 *
 * Embedded mode implies local transport mode.
 */
export function isEmbeddedMode(): boolean {
  try {
    if (typeof window !== 'undefined') {
      // Explicit query param takes precedence
      const queryMode = new URLSearchParams(window.location.search).get('mode');
      if (queryMode === 'embedded') {
        return true;
      }

      // Check if we're in an iframe
      try {
        return window.self !== window.top;
      } catch {
        // Cross-origin iframe - assume embedded
        return true;
      }
    }
  } catch {
    // Ignore non-browser environments
  }

  return false;
}
