/**
 * test-deck.cjs - Test CardManager and deck validation
 * 
 * Populates CardManager from ptcg-server exports and validates the starter
 * deck. Useful for debugging card registration and deck validation issues.
 * 
 * Prerequisites:
 *   - ptcg-server compiled (make server-compile or npm run compile in ptcg-server)
 * 
 * Usage:
 *   node idg_mds/test-deck.cjs
 * 
 * Expected output:
 *   - Shows total cards found
 *   - Confirms Magnemite SVI and Lightning Energy SVE are FOUND
 *   - Shows deck validation results (should be isValid: true)
 */
// Test deck validation with CardManager initialized
const { DeckAnalyser, Format, GameSettings, CardManager } = require('../ptcg-server/output');
const PtcgServer = require('../ptcg-server/output');

// ---- Populate CardManager (mimics ensureCardManagerInitialized) ----
function getLocalRuntimeCards() {
  const cards = [];
  const seen = new Set();

  for (const value of Object.values(PtcgServer)) {
    if (!Array.isArray(value) || value.length === 0) {
      continue;
    }

    const looksLikeCardArray = value.every(item => {
      return item && typeof item.fullName === 'string' && typeof item.name === 'string';
    });

    if (!looksLikeCardArray) {
      continue;
    }

    for (const card of value) {
      if (!seen.has(card.fullName)) {
        seen.add(card.fullName);
        cards.push(card);
      }
    }
  }

  return cards;
}

const cardManager = CardManager.getInstance();
const allCards = getLocalRuntimeCards();
console.log('Total cards found in ptcg-server exports:', allCards.length);

for (const card of allCards) {
  if (!cardManager.isCardDefined(card.fullName)) {
    cardManager.defineCard(card);
  }
}
console.log('CardManager populated with', cardManager.getAllCards().length, 'cards');

// Check specific cards from our deck
console.log('\nChecking deck cards:');
console.log('  Magnemite SVI:', cardManager.getCardByName('Magnemite SVI') ? 'FOUND' : 'NOT FOUND');
console.log('  Lightning Energy SVE:', cardManager.getCardByName('Lightning Energy SVE') ? 'FOUND' : 'NOT FOUND');

// ---- Now test deck validation ----
const deck = [
  'Magnemite SVI',
  'Magnemite SVI',
  'Magnemite SVI',
  'Magnemite SVI',
  ...Array(56).fill('Lightning Energy SVE')
];

console.log('Deck size:', deck.length);
console.log('Deck sample:', deck.slice(0, 5));

const analyser = new DeckAnalyser(deck);

console.log('\nDeck analysis:');
console.log('isValid (undefined format):', analyser.isValid(undefined));
console.log('isValid (STANDARD):', analyser.isValid(Format.STANDARD));
console.log('isValid (UNLIMITED):', analyser.isValid(Format.UNLIMITED));

// Check what the default format is
const settings = new GameSettings();
console.log('\nDefault GameSettings format:', settings.format);
console.log('Format.STANDARD:', Format.STANDARD);
console.log('Format.UNLIMITED:', Format.UNLIMITED);

// Try to get more info about why validation might fail
try {
  console.log('\nAnalyser details:');
  console.log('  deckSize:', deck.length);
  
  // Check if cards exist in the card registry
  const cards = analyser.cards || [];
  console.log('  cards found:', cards.length);
  if (cards.length === 0) {
    console.log('  WARNING: No cards were found! Card names might not be recognized.');
  }
} catch (e) {
  console.error('Error analyzing:', e.message);
}
