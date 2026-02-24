import { Card, CardManager } from 'ptcg-server';
// Import only the sets we need for the starter deck to keep bundle size manageable
// For a full local mode, we'd need to load all sets (but that makes the bundle huge)
import { setScarletAndViolet } from 'ptcg-server/dist/sets/set-scarlet-and-violet';
import { setScarletAndVioletEnergy } from 'ptcg-server/dist/sets/set-scarlet-and-violet-energy';

let cachedLocalRuntimeCards: Card[] | undefined;
let cardManagerInitialized = false;

/**
 * Returns the minimal set of cards needed for local mode.
 * Currently just includes the starter deck cards.
 */
export function getLocalRuntimeCards(): Card[] {
  if (cachedLocalRuntimeCards) {
    return cachedLocalRuntimeCards;
  }

  const cards: Card[] = [];
  const seen = new Set<string>();

  // Add cards from the sets we imported
  const allSets: Card[][] = [setScarletAndViolet, setScarletAndVioletEnergy];
  
  for (const set of allSets) {
    for (const card of set) {
      if (!seen.has(card.fullName)) {
        seen.add(card.fullName);
        cards.push(card);
      }
    }
  }

  cachedLocalRuntimeCards = cards;
  return cachedLocalRuntimeCards;
}

/**
 * Populates the CardManager singleton with all card sets from ptcg-server.
 * This must be called before any game operations that rely on CardManager
 * (e.g., AddPlayerAction, DeckAnalyser).
 */
export function ensureCardManagerInitialized(): void {
  if (cardManagerInitialized) {
    return;
  }

  const cardManager = CardManager.getInstance();
  const cards = getLocalRuntimeCards();

  // Group cards by set for defineSet (though we can also just iterate)
  // CardManager.defineSet checks for duplicates, so we need to be careful.
  // Since getLocalRuntimeCards already deduplicates, we can add one by one.
  for (const card of cards) {
    if (!cardManager.isCardDefined(card.fullName)) {
      cardManager.defineCard(card);
    }
  }

  cardManagerInitialized = true;
}
