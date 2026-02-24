import { GameSettings } from 'ptcg-server';

export function createLocalGameSettings(): GameSettings {
  const settings = new GameSettings();
  settings.recordingEnabled = false;
  return settings;
}
