import { State } from '../store/state/state';

export interface IMatchRecorder {
  onStateChange(state: State): void;
  cleanup(): void;
}
