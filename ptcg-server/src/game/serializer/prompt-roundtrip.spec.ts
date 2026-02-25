/**
 * Prompt Roundtrip Tests
 *
 * Phase H-1: Verify all prompt types serialize/deserialize correctly
 * and that their decode() methods work with typical inputs.
 *
 * This ensures prompt resolution parity between socket and local transport.
 */

import { GameMessage } from '../game-message';
import { State } from '../store/state/state';
import { CardList } from '../store/state/card-list';
import { PromptSerializer } from './prompt.serializer';
import { SerializerContext } from './serializer.interface';

// Import prompt types used in tests
import { AlertPrompt } from '../store/prompts/alert-prompt';
import { CoinFlipPrompt } from '../store/prompts/coin-flip-prompt';
import { ConfirmPrompt } from '../store/prompts/confirm-prompt';
import { SelectPrompt } from '../store/prompts/select-prompt';
import { SelectOptionPrompt } from '../store/prompts/select-option-prompt';
import { ShuffleDeckPrompt } from '../store/prompts/shuffle-prompt';
import { ShuffleHandPrompt } from '../store/prompts/shuffle-hand-prompt';
import { WaitPrompt } from '../store/prompts/wait-prompt';
import { ShowCardsPrompt } from '../store/prompts/show-cards-prompt';
import { ConfirmCardsPrompt } from '../store/prompts/confirm-cards-prompt';
import { ShowMulliganPrompt } from '../store/prompts/show-mulligan-prompt';
import { OrderCardsPrompt } from '../store/prompts/order-cards-prompt';

describe('Prompt Roundtrip Tests', () => {
  let serializer: PromptSerializer;
  let context: SerializerContext;
  let mockCardList: CardList;

  beforeEach(() => {
    serializer = new PromptSerializer();
    context = { cards: [] };
    mockCardList = new CardList();
  });

  describe('Serialization Roundtrip', () => {
    // Test registered prompt types serialize and deserialize correctly

    it('should roundtrip AlertPrompt', () => {
      const prompt = new AlertPrompt(1, GameMessage.COIN_FLIP);
      const serialized = serializer.serialize(prompt);
      const restored = serializer.deserialize(serialized, context);

      expect(restored instanceof AlertPrompt).toBe(true);
      expect(restored.playerId).toBe(1);
      expect((restored as AlertPrompt).message).toBe(GameMessage.COIN_FLIP);
    });

    it('should roundtrip CoinFlipPrompt', () => {
      const prompt = new CoinFlipPrompt(1, GameMessage.COIN_FLIP);
      const serialized = serializer.serialize(prompt);
      const restored = serializer.deserialize(serialized, context);

      expect(restored instanceof CoinFlipPrompt).toBe(true);
      expect(restored.playerId).toBe(1);
    });

    it('should roundtrip ConfirmPrompt', () => {
      const prompt = new ConfirmPrompt(1, GameMessage.GO_FIRST);
      const serialized = serializer.serialize(prompt);
      const restored = serializer.deserialize(serialized, context);

      expect(restored instanceof ConfirmPrompt).toBe(true);
      expect(restored.playerId).toBe(1);
      expect((restored as ConfirmPrompt).message).toBe(GameMessage.GO_FIRST);
    });

    it('should roundtrip SelectPrompt', () => {
      const prompt = new SelectPrompt(1, GameMessage.CHOOSE_ATTACK_TO_COPY, ['Attack1', 'Attack2']);
      const serialized = serializer.serialize(prompt);
      const restored = serializer.deserialize(serialized, context);

      expect(restored instanceof SelectPrompt).toBe(true);
      expect((restored as SelectPrompt).values).toEqual(['Attack1', 'Attack2']);
    });

    it('should roundtrip SelectOptionPrompt', () => {
      const prompt = new SelectOptionPrompt(1, GameMessage.CHOOSE_ATTACK_TO_COPY, ['Option1', 'Option2']);
      const serialized = serializer.serialize(prompt);
      const restored = serializer.deserialize(serialized, context);

      expect(restored instanceof SelectOptionPrompt).toBe(true);
      expect((restored as SelectOptionPrompt).values).toEqual(['Option1', 'Option2']);
    });

    it('should roundtrip ShuffleDeckPrompt', () => {
      const prompt = new ShuffleDeckPrompt(1);
      const serialized = serializer.serialize(prompt);
      const restored = serializer.deserialize(serialized, context);

      expect(restored instanceof ShuffleDeckPrompt).toBe(true);
      expect(restored.playerId).toBe(1);
    });

    it('should roundtrip ShuffleHandPrompt', () => {
      const prompt = new ShuffleHandPrompt(1);
      const serialized = serializer.serialize(prompt);
      const restored = serializer.deserialize(serialized, context);

      expect(restored instanceof ShuffleHandPrompt).toBe(true);
      expect(restored.playerId).toBe(1);
    });

    it('should roundtrip WaitPrompt', () => {
      const prompt = new WaitPrompt(1, 3000, 'Test wait');
      const serialized = serializer.serialize(prompt);
      const restored = serializer.deserialize(serialized, context);

      expect(restored instanceof WaitPrompt).toBe(true);
      expect((restored as WaitPrompt).duration).toBe(3000);
    });

    it('should roundtrip ShowCardsPrompt', () => {
      const prompt = new ShowCardsPrompt(1, GameMessage.CARDS_SHOWED_BY_EFFECT, []);
      const serialized = serializer.serialize(prompt);
      const restored = serializer.deserialize(serialized, context);

      expect(restored instanceof ShowCardsPrompt).toBe(true);
    });

    it('should roundtrip ConfirmCardsPrompt', () => {
      const prompt = new ConfirmCardsPrompt(1, GameMessage.CARDS_SHOWED_BY_EFFECT, []);
      const serialized = serializer.serialize(prompt);
      const restored = serializer.deserialize(serialized, context);

      expect(restored instanceof ConfirmCardsPrompt).toBe(true);
    });

    it('should roundtrip ShowMulliganPrompt', () => {
      const prompt = new ShowMulliganPrompt(1, GameMessage.MULLIGAN, []);
      const serialized = serializer.serialize(prompt);
      const restored = serializer.deserialize(serialized, context);

      expect(restored instanceof ShowMulliganPrompt).toBe(true);
    });

    it('should roundtrip OrderCardsPrompt', () => {
      const prompt = new OrderCardsPrompt(1, GameMessage.CHOOSE_CARDS_ORDER, mockCardList);
      const serialized = serializer.serialize(prompt);
      const restored = serializer.deserialize(serialized, context);

      expect(restored instanceof OrderCardsPrompt).toBe(true);
    });
  });

  describe('Decode/Validate Contract', () => {
    // Test that decode() and validate() work correctly for key prompt types

    it('CoinFlipPrompt: decode boolean result', () => {
      const prompt = new CoinFlipPrompt(1, GameMessage.COIN_FLIP);

      // Decode should pass through boolean
      expect(prompt.decode(true, {} as State)).toBe(true);
      expect(prompt.decode(false, {} as State)).toBe(false);
    });

    it('ConfirmPrompt: validate boolean result', () => {
      const prompt = new ConfirmPrompt(1, GameMessage.GO_FIRST);

      expect(prompt.validate(true, {} as State)).toBe(true);
      expect(prompt.validate(false, {} as State)).toBe(true);
    });

    it('SelectPrompt: decode index', () => {
      const prompt = new SelectPrompt(1, GameMessage.CHOOSE_ATTACK_TO_COPY, ['Attack1', 'Attack2', 'Attack3']);

      expect(prompt.decode(0, {} as State)).toBe(0);
      expect(prompt.decode(1, {} as State)).toBe(1);
      expect(prompt.decode(2, {} as State)).toBe(2);
    });

    it('SelectPrompt: validate accepts any index (base class behavior)', () => {
      // SelectPrompt uses base Prompt.validate() which always returns true
      // Validation of index bounds happens at UI/transport layer
      const prompt = new SelectPrompt(1, GameMessage.CHOOSE_ATTACK_TO_COPY, ['A', 'B']);

      expect(prompt.validate(0, {} as State)).toBe(true);
      expect(prompt.validate(1, {} as State)).toBe(true);
      // Base class always returns true - this is expected
      expect(prompt.validate(2, {} as State)).toBe(true);
    });

    it('ShuffleDeckPrompt: validate shuffle permutation', () => {
      const prompt = new ShuffleDeckPrompt(1);
      const mockState = {
        players: [{ id: 1, deck: { cards: [{}, {}, {}] } }]
      } as unknown as State;

      // Valid permutation of [0, 1, 2]
      expect(prompt.validate([0, 1, 2], mockState)).toBe(true);
      expect(prompt.validate([2, 0, 1], mockState)).toBe(true);
      expect(prompt.validate([1, 2, 0], mockState)).toBe(true);

      // Invalid: wrong length
      expect(prompt.validate([0, 1], mockState)).toBe(false);

      // Invalid: duplicate indices
      expect(prompt.validate([0, 0, 1], mockState)).toBe(false);

      // Invalid: out of bounds
      expect(prompt.validate([0, 1, 3], mockState)).toBe(false);
    });

    it('OrderCardsPrompt: validate order permutation', () => {
      mockCardList.cards = [{} as any, {} as any, {} as any];
      const prompt = new OrderCardsPrompt(1, GameMessage.CHOOSE_CARDS_ORDER, mockCardList);

      // Valid permutation
      expect(prompt.validate([0, 1, 2])).toBe(true);
      expect(prompt.validate([2, 1, 0])).toBe(true);

      // Invalid: wrong length
      expect(prompt.validate([0, 1])).toBe(false);
    });
  });

  describe('Serializer Coverage', () => {
    it('should have all expected prompt types registered', () => {
      // Verify the serializer knows about all prompt types we use
      const expectedTypes = [
        'AlertPrompt',
        'AttachEnergyPrompt',
        'ChooseAttackPrompt',
        'ChooseCardsPrompt',
        'ChooseEnergyPrompt',
        'ChoosePokemonPrompt',
        'ChoosePrizePrompt',
        'CoinFlipPrompt',
        'ConfirmPrompt',
        'ConfirmCardsPrompt',
        'DiscardEnergyPrompt',
        'InvitePlayerPrompt',
        'MoveDamagePrompt',
        'MoveEnergyPrompt',
        'OrderCardsPrompt',
        'PutDamagePrompt',
        'RemoveDamagePrompt',
        'SelectPrompt',
        'SelectOptionPrompt',
        'ShowCardsPrompt',
        'ShowMulliganPrompt',
        'ShuffleDeckPrompt',
        'ShuffleHandPrompt',
        'WaitPrompt',
      ];

      for (const type of expectedTypes) {
        expect(serializer.types).toContain(type);
      }
    });

    it('should serialize and deserialize preserving prototype chain', () => {
      // Test that deserialized prompts have correct methods available
      const prompt = new CoinFlipPrompt(1, GameMessage.COIN_FLIP);
      const serialized = serializer.serialize(prompt);
      const restored = serializer.deserialize(serialized, context) as CoinFlipPrompt;

      // Check prototype chain is intact
      expect(typeof restored.decode).toBe('function');
      expect(typeof restored.validate).toBe('function');

      // Verify methods work
      expect(restored.decode(true, {} as State)).toBe(true);
      expect(restored.validate(true, {} as State)).toBe(true);
    });
  });
});
