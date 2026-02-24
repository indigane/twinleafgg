/**
 * test-store.cjs - Test Store and game state basics
 * 
 * Creates a Store, adds two players, and verifies state transitions.
 * Useful for debugging game engine issues at the Store level.
 * 
 * Prerequisites:
 *   - ptcg-server compiled (make server-compile or npm run compile in ptcg-server)
 *   - CardManager must be populated (this script may need cards registered)
 * 
 * Usage:
 *   node idg_mds/test-store.cjs
 * 
 * Expected output:
 *   - Shows state changes as players are added
 *   - Verifies state serialization round-trip
 */
// Quick test to verify Store + AddPlayerAction behavior
const { Store, AddPlayerAction, GamePhase, StateSerializer, Base64 } = require('../ptcg-server/output');

const deck = [
  'Magnemite SVI',
  'Magnemite SVI',
  'Magnemite SVI',
  'Magnemite SVI',
  ...Array(56).fill('Lightning Energy SVE')
];

console.log('Deck size:', deck.length);

const store = new Store({
  onStateChange: (state) => {
    console.log('State changed:', {
      phase: state.phase,
      playerCount: state.players.length,
      turn: state.turn,
      players: state.players.map(p => ({ id: p.id, name: p.name }))
    });
  }
});

console.log('Initial state:', {
  phase: store.state.phase,
  playerCount: store.state.players.length
});

try {
  console.log('\nAdding player 1...');
  store.dispatch(new AddPlayerAction(1, 'Local Player', deck));
  console.log('After player 1:', {
    phase: store.state.phase,
    playerCount: store.state.players.length
  });

  console.log('\nAdding player 2...');
  store.dispatch(new AddPlayerAction(2, 'Local Opponent', deck));
  console.log('After player 2:', {
    phase: store.state.phase,
    playerCount: store.state.players.length,
    turn: store.state.turn,
    activePlayer: store.state.activePlayer
  });

  if (store.state.players.length >= 2) {
    console.log('\nPlayers:');
    store.state.players.forEach((p, i) => {
      console.log(`  Player ${i}:`, { id: p.id, name: p.name });
    });
  }

  // Serialize state to see what would be sent to the client
  const serializer = new StateSerializer();
  const base64 = new Base64();
  const serializedState = serializer.serialize(store.state);
  const encoded = base64.encode(serializedState);
  console.log('\nSerialized state length:', encoded.length);

  // Deserialize to verify round-trip
  const decoded = base64.decode(encoded);
  const deserialized = serializer.deserialize(decoded);
  console.log('\nDeserialized state:', {
    phase: deserialized.phase,
    playerCount: deserialized.players.length,
    turn: deserialized.turn,
    players: deserialized.players.map(p => ({ id: p.id, name: p.name }))
  });

} catch (error) {
  console.error('Error:', error.message);
  console.error(error.stack);
}
