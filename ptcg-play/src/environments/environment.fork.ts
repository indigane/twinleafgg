import { environment as prodEnvironment } from './environment.prod';

export const environment = {
  ...prodEnvironment,
  apiUrl: '', // Not needed for offline mode
  offline: true,
};
