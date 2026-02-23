import { Base64, StateSerializer } from './browser';

describe('browser runtime contract', () => {
  it('exports serializer primitives used by browser simulation', () => {
    expect(new Base64()).toBeTruthy();
    expect(new StateSerializer()).toBeTruthy();
  });
});
