/**
 * State Roundtrip Tests
 *
 * Phase H-2: Verify game states serialize/deserialize correctly.
 * This ensures state restore parity between socket and local transport.
 */

import { StateSerializer } from './state-serializer';
import { State, GamePhase, GameWinner } from '../store/state/state';
import { SpecialCondition } from '../store/card/card-types';
import { setupGame, padDeck } from '../../sets/tests/test-helpers';

// Use cards that exist in the test environment (SIT = Silver Tempest, BRS = Brilliant Stars)
const CARD_1 = 'Ralts SIT';
const CARD_2 = 'Manaphy BRS';
const CARD_3 = 'Kirlia SIT';
const CARD_4 = 'Gardevoir SIT';

describe('State Roundtrip Tests', () => {
  let serializer: StateSerializer;

  beforeEach(() => {
    serializer = new StateSerializer();
  });

  describe('Basic State Serialization', () => {
    it('should roundtrip a minimal game state', () => {
      const { state } = setupGame({
        player1: {
          active: { card: CARD_1 },
          deck: padDeck(10),
        },
        player2: {
          active: { card: CARD_2 },
          deck: padDeck(10),
        },
      });

      // Set known cards for deserialization
      setupStateForSerialization(state);
      

      const serialized = serializer.serialize(state);
      const restored = serializer.deserialize(serialized);

      // Verify basic state properties
      expect(restored.phase).toBe(state.phase);
      expect(restored.turn).toBe(state.turn);
      expect(restored.activePlayer).toBe(state.activePlayer);
      expect(restored.winner).toBe(state.winner);
      expect(restored.players.length).toBe(2);
    });

    it('should roundtrip state with damage on Pokemon', () => {
      const { state } = setupGame({
        player1: {
          active: { card: CARD_1, damage: 30 },
          deck: padDeck(10),
        },
        player2: {
          active: { card: CARD_2, damage: 50 },
          deck: padDeck(10),
        },
      });

      setupStateForSerialization(state);
      

      const serialized = serializer.serialize(state);
      const restored = serializer.deserialize(serialized);

      expect(restored.players[0].active.damage).toBe(30);
      expect(restored.players[1].active.damage).toBe(50);
    });

    it('should roundtrip state with attached energy', () => {
      const { state } = setupGame({
        player1: {
          active: {
            card: CARD_1,
            energy: ['Water Energy SVE', 'Water Energy SVE'],
          },
          deck: padDeck(10),
        },
        player2: {
          active: { card: CARD_2 },
          deck: padDeck(10),
        },
      });

      setupStateForSerialization(state);
      

      const serialized = serializer.serialize(state);
      const restored = serializer.deserialize(serialized);

      // Active should have Pokemon + 2 energy = 3 cards
      expect(restored.players[0].active.cards.length).toBe(3);
    });

    it('should roundtrip state with bench Pokemon', () => {
      const { state } = setupGame({
        player1: {
          active: { card: CARD_1 },
          bench: [
            { card: CARD_3 },
            { card: CARD_4 },
          ],
          deck: padDeck(10),
        },
        player2: {
          active: { card: CARD_2 },
          deck: padDeck(10),
        },
      });

      setupStateForSerialization(state);
      

      const serialized = serializer.serialize(state);
      const restored = serializer.deserialize(serialized);

      // Check bench slots have Pokemon
      expect(restored.players[0].bench[0].cards.length).toBe(1);
      expect(restored.players[0].bench[1].cards.length).toBe(1);
      expect(restored.players[0].bench[2].cards.length).toBe(0); // empty slot
    });
  });

  describe('Game Phase and Turn State', () => {
    it('should roundtrip different game phases', () => {
      const phases = [
        GamePhase.SETUP,
        GamePhase.PLAYER_TURN,
        GamePhase.ATTACK,
        GamePhase.BETWEEN_TURNS,
        GamePhase.FINISHED,
      ];

      for (const phase of phases) {
        const { state } = setupGame({
          player1: {
            active: { card: CARD_1 },
            deck: padDeck(5),
          },
          player2: {
            active: { card: CARD_2 },
            deck: padDeck(5),
          },
        });

        state.phase = phase;

        setupStateForSerialization(state);
        

        const serialized = serializer.serialize(state);
        const restored = serializer.deserialize(serialized);

        expect(restored.phase).toBe(phase);
      }
    });

    it('should roundtrip winner state', () => {
      const { state } = setupGame({
        player1: {
          active: { card: CARD_1 },
          deck: padDeck(5),
        },
        player2: {
          active: { card: CARD_2 },
          deck: padDeck(5),
        },
      });

      state.phase = GamePhase.FINISHED;
      state.winner = GameWinner.PLAYER_1;

      setupStateForSerialization(state);
      

      const serialized = serializer.serialize(state);
      const restored = serializer.deserialize(serialized);

      expect(restored.phase).toBe(GamePhase.FINISHED);
      expect(restored.winner).toBe(GameWinner.PLAYER_1);
    });

    it('should roundtrip turn counter', () => {
      const { state } = setupGame({
        player1: {
          active: { card: CARD_1 },
          deck: padDeck(5),
        },
        player2: {
          active: { card: CARD_2 },
          deck: padDeck(5),
        },
        turn: 5,
      });

      setupStateForSerialization(state);
      

      const serialized = serializer.serialize(state);
      const restored = serializer.deserialize(serialized);

      expect(restored.turn).toBe(5);
    });
  });

  describe('Special Conditions', () => {
    it('should roundtrip Pokemon with special conditions', () => {
      const { state, player1 } = setupGame({
        player1: {
          active: { card: CARD_1 },
          deck: padDeck(5),
        },
        player2: {
          active: { card: CARD_2 },
          deck: padDeck(5),
        },
      });

      // Add special conditions
      player1.active.addSpecialCondition(SpecialCondition.POISONED);
      player1.active.addSpecialCondition(SpecialCondition.CONFUSED);

      setupStateForSerialization(state);
      

      const serialized = serializer.serialize(state);
      const restored = serializer.deserialize(serialized);

      expect(restored.players[0].active.specialConditions).toContain(SpecialCondition.POISONED);
      expect(restored.players[0].active.specialConditions).toContain(SpecialCondition.CONFUSED);
    });
  });

  describe('Card Zone Roundtrip', () => {
    it('should roundtrip cards in hand', () => {
      const { state } = setupGame({
        player1: {
          active: { card: CARD_1 },
          hand: [CARD_3, CARD_4, 'Water Energy SVE'],
          deck: padDeck(5),
        },
        player2: {
          active: { card: CARD_2 },
          deck: padDeck(5),
        },
      });

      setupStateForSerialization(state);
      

      const serialized = serializer.serialize(state);
      const restored = serializer.deserialize(serialized);

      expect(restored.players[0].hand.cards.length).toBe(3);
    });

    it('should roundtrip cards in discard', () => {
      const { state } = setupGame({
        player1: {
          active: { card: CARD_1 },
          discard: [CARD_3, 'Water Energy SVE'],
          deck: padDeck(5),
        },
        player2: {
          active: { card: CARD_2 },
          deck: padDeck(5),
        },
      });

      setupStateForSerialization(state);
      

      const serialized = serializer.serialize(state);
      const restored = serializer.deserialize(serialized);

      expect(restored.players[0].discard.cards.length).toBe(2);
    });

    it('should roundtrip prize cards', () => {
      const { state } = setupGame({
        player1: {
          active: { card: CARD_1 },
          deck: padDeck(5),
          prizeCount: 4,
        },
        player2: {
          active: { card: CARD_2 },
          deck: padDeck(5),
          prizeCount: 6,
        },
      });

      setupStateForSerialization(state);
      

      const serialized = serializer.serialize(state);
      const restored = serializer.deserialize(serialized);

      // Count non-empty prize slots
      const p1Prizes = restored.players[0].prizes.filter(p => p.cards.length > 0).length;
      const p2Prizes = restored.players[1].prizes.filter(p => p.cards.length > 0).length;

      expect(p1Prizes).toBe(4);
      expect(p2Prizes).toBe(6);
    });
  });

  describe('Diff Serialization', () => {
    it('should serialize and apply state diff', () => {
      const { state } = setupGame({
        player1: {
          active: { card: CARD_1 },
          deck: padDeck(10),
        },
        player2: {
          active: { card: CARD_2 },
          deck: padDeck(10),
        },
      });

      setupStateForSerialization(state);
      

      // Get base serialized state
      const baseSerialized = serializer.serialize(state);

      // Modify state
      state.turn = 3;
      state.players[0].active.damage = 40;

      // Serialize diff
      const diffSerialized = serializer.serializeDiff(baseSerialized, state);

      // Apply diff and verify
      const restored = serializer.deserializeDiff(baseSerialized, diffSerialized);

      expect(restored.turn).toBe(3);
      expect(restored.players[0].active.damage).toBe(40);
    });

    it('should return full state when base is undefined', () => {
      const { state } = setupGame({
        player1: {
          active: { card: CARD_1 },
          deck: padDeck(5),
        },
        player2: {
          active: { card: CARD_2 },
          deck: padDeck(5),
        },
      });

      setupStateForSerialization(state);
      

      const serialized = serializer.serializeDiff(undefined, state);
      const restored = serializer.deserializeDiff(undefined, serialized);

      expect(restored.phase).toBe(state.phase);
      expect(restored.turn).toBe(state.turn);
    });
  });

  describe('Card References', () => {
    it('should preserve card IDs through serialization', () => {
      const { state, player1 } = setupGame({
        player1: {
          active: { card: CARD_1 },
          deck: padDeck(5),
        },
        player2: {
          active: { card: CARD_2 },
          deck: padDeck(5),
        },
      });

      setupStateForSerialization(state);

      // Capture ID after setup (which re-assigns IDs to create dense cardNames array)
      const originalActiveId = player1.active.cards[0].id;

      const serialized = serializer.serialize(state);
      const restored = serializer.deserialize(serialized);

      expect(restored.players[0].active.cards[0].id).toBe(originalActiveId);
    });

    it('should preserve cardNames array', () => {
      const { state } = setupGame({
        player1: {
          active: { card: CARD_1 },
          deck: padDeck(5),
        },
        player2: {
          active: { card: CARD_2 },
          deck: padDeck(5),
        },
      });

      // cardNames is populated by setupStateForSerialization
      setupStateForSerialization(state);

      const serialized = serializer.serialize(state);
      const restored = serializer.deserialize(serialized);

      expect(restored.cardNames.length).toBeGreaterThan(0);
      expect(restored.cardNames).toContain(CARD_1);
      expect(restored.cardNames).toContain(CARD_2);
    });
  });

  describe('Player State Properties', () => {
    it('should roundtrip player tracking properties', () => {
      const { state, player1 } = setupGame({
        player1: {
          active: { card: CARD_1 },
          deck: padDeck(5),
        },
        player2: {
          active: { card: CARD_2 },
          deck: padDeck(5),
        },
      });

      player1.supporterTurn = 2;
      player1.retreatedTurn = 3;
      player1.energyPlayedTurn = 3;
      player1.usedGX = true;

      setupStateForSerialization(state);
      

      const serialized = serializer.serialize(state);
      const restored = serializer.deserialize(serialized);

      expect(restored.players[0].supporterTurn).toBe(2);
      expect(restored.players[0].retreatedTurn).toBe(3);
      expect(restored.players[0].energyPlayedTurn).toBe(3);
      expect(restored.players[0].usedGX).toBe(true);
    });
  });
});

/**
 * Collect all cards from a state for setKnownCards.
 * Re-assigns card IDs starting from 0 (like the real game does)
 * and builds state.cardNames as a dense array.
 */
function setupStateForSerialization(state: State): void {
  const cards: any[] = [];

  for (const player of state.players) {
    // Active
    cards.push(...player.active.cards);

    // Bench
    for (const bench of player.bench) {
      cards.push(...bench.cards);
    }

    // Hand
    cards.push(...player.hand.cards);

    // Deck
    cards.push(...player.deck.cards);

    // Discard
    cards.push(...player.discard.cards);

    // Prizes
    for (const prize of player.prizes) {
      cards.push(...prize.cards);
    }

    // Lost zone
    cards.push(...player.lostzone.cards);

    // Stadium
    cards.push(...player.stadium.cards);

    // Supporter
    cards.push(...player.supporter.cards);
  }

  // Re-assign card IDs starting from 0 (mimics real game behavior from setup-reducer.ts)
  // This creates a dense cardNames array that survives JSON serialization
  const cardNames: string[] = [];
  for (const card of cards) {
    card.id = cardNames.length;
    cardNames.push(card.fullName);
  }
  state.cardNames = cardNames;

  // Set known cards for deserialization
  StateSerializer.setKnownCards(cards);
}
