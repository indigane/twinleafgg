import { State } from '../game/store/state/state';

export class MatchRecorder {
  constructor(core: any) {}
  public onStateChange(state: State): void {
    // Do nothing
  }

  public cleanup(): void {
    // Do nothing
  }
}
