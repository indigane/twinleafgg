# Integration API Contract

## Overview

The TCG Simulator is designed to be embedded in outer projects (e.g., RPG games with deck-building) via an iframe. Communication happens through the browser's `postMessage` API.

## Embedding Model

Use the `/embed` route with `transport=local` query parameter for browser-only operation:

```html
<iframe id="tcg-simulator" src="https://your-host/embed?transport=local"></iframe>
```

The simulator will:
1. Show a "ready" state on load
2. Send a `ready` message to the parent window
3. Wait for a `startMatch` message with deck configuration
4. Navigate to the game table and run the match
5. Send `matchEnded` when the game concludes

```javascript
const iframe = document.getElementById('tcg-simulator');
const simulator = iframe.contentWindow;

// Send messages to simulator
simulator.postMessage({ type: 'startMatch', payload: {...} }, '*');

// Receive messages from simulator
window.addEventListener('message', (event) => {
  if (event.data.type === 'matchEnded') {
    const { result, reason } = event.data.payload;
    // Handle match result: 'win', 'loss', or 'draw'
  }
});
```

## Embedded Mode Detection

The simulator detects embedded mode via:
1. Query parameter: `?mode=embedded`
2. Iframe detection: `window.self !== window.top`

When embedded, the toolbar is hidden and the app routes directly to `/embed`.

## Message Types

### Outer Project → Simulator

| Message Type | Description |
|--------------|-------------|
| `getCardCatalog` | Request available cards and sets |
| `validateDeck` | Validate a deck against format rules |
| `startMatch` | Start a match with configuration |

### Simulator → Outer Project

| Message Type | Description |
|--------------|-------------|
| `ready` | Simulator initialized and ready for commands |
| `cardCatalog` | Response with card/set data |
| `deckValidation` | Response with validation results |
| `matchStarted` | Match has begun |
| `matchEnded` | Match completed with result |
| `matchError` | Match encountered an error |

---

## Message Payloads

### `ready`

Sent by simulator when fully loaded and ready to receive commands.

```typescript
{
  type: 'ready',
  payload: {
    version: string;  // Simulator version
  }
}
```

### `getCardCatalog`

Request the full card catalog or a filtered subset.

```typescript
// Request
{
  type: 'getCardCatalog',
  payload: {
    filter?: {
      sets?: string[];        // Filter by set codes
      superTypes?: SuperType[]; // POKEMON, TRAINER, ENERGY
      format?: Format;        // Only cards legal in format
    }
  }
}

// Response: cardCatalog
{
  type: 'cardCatalog',
  payload: {
    sets: SetInfo[];
    cards: CardInfo[];
  }
}
```

### `validateDeck`

Validate a deck against game rules. Returns issues but does NOT block - outer project decides policy.

```typescript
// Request
{
  type: 'validateDeck',
  payload: {
    cards: string[];  // Array of card fullNames (e.g., "Pikachu SVI 25")
    format?: Format;  // Format to validate against (default: STANDARD)
  }
}

// Response: deckValidation
{
  type: 'deckValidation',
  payload: {
    valid: boolean;
    issues: DeckIssue[];
    deckTypes: CardType[];  // Primary Pokemon types in deck
  }
}
```

### `startMatch`

Start a match with the provided configuration.

```typescript
// Request
{
  type: 'startMatch',
  payload: {
    playerDeck: DeckConfig;
    botDeck: DeckConfig;
    settings?: MatchSettings;
  }
}

// DeckConfig
{
  cards: string[];           // Card fullNames
  name?: string;             // Deck name (for display)
}

// MatchSettings
{
  format?: Format;           // Game format (default: STANDARD)
  timeLimit?: number;        // Time limit in seconds (0 = unlimited)
  botDifficulty?: 'easy' | 'medium' | 'hard';  // Default: 'medium'
}
```

### `matchStarted`

Sent when match setup is complete and gameplay begins.

```typescript
{
  type: 'matchStarted',
  payload: {
    matchId: string;
  }
}
```

### `matchEnded`

Sent when match concludes.

```typescript
{
  type: 'matchEnded',
  payload: {
    matchId: string;
    result: 'win' | 'loss' | 'draw';  // From player's perspective
    reason: MatchEndReason;
    // Future expansion: stats, replay data, etc.
  }
}

// MatchEndReason
type MatchEndReason =
  | 'knockout'       // Opponent has no Pokemon left
  | 'prizes'         // Player took all prize cards
  | 'deckout'        // Opponent couldn't draw
  | 'concede'        // Opponent conceded
  | 'timeout'        // Opponent ran out of time
  | 'player_concede' // Player conceded
  | 'player_deckout' // Player couldn't draw
  | 'player_timeout';// Player ran out of time
```

### `matchError`

Sent if match encounters an unrecoverable error.

```typescript
{
  type: 'matchError',
  payload: {
    matchId?: string;
    error: string;
    code: MatchErrorCode;
  }
}

// MatchErrorCode
type MatchErrorCode =
  | 'INVALID_DECK'
  | 'GAME_STATE_ERROR'
  | 'UNKNOWN_ERROR';
```

---

## Data Types

### SetInfo

```typescript
interface SetInfo {
  code: string;       // e.g., "SVI", "PAF"
  name: string;       // e.g., "Scarlet & Violet", "Paldean Fates"
  cardCount: number;  // Number of cards in set
}
```

### CardInfo

Minimal card info for deck-building. Full details available via card lookup.

```typescript
interface CardInfo {
  fullName: string;     // Unique ID: "CardName SET" (e.g., "Pikachu SVI")
  name: string;         // Display name
  set: string;          // Set code
  setNumber: string;    // Card number in set
  superType: SuperType; // POKEMON, TRAINER, ENERGY
  
  // Pokemon-specific (when superType === POKEMON)
  cardType?: CardType;        // Primary type (FIRE, WATER, etc.)
  stage?: Stage;              // BASIC, STAGE_1, STAGE_2, etc.
  hp?: number;
  evolvesFrom?: string;       // Name of previous evolution
  
  // Trainer-specific (when superType === TRAINER)
  trainerType?: TrainerType;  // ITEM, SUPPORTER, STADIUM, TOOL
  
  // Energy-specific (when superType === ENERGY)
  energyType?: EnergyType;    // BASIC, SPECIAL
  provides?: CardType[];      // Energy types provided
  
  // Common
  regulationMark?: string;    // For format legality
  tags?: string[];            // POKEMON_EX, ACE_SPEC, RADIANT, etc.
  text?: string;              // Rules text (trainers/special energy)
  
  // Attacks (Pokemon)
  attacks?: AttackInfo[];
  
  // Abilities (Pokemon)
  abilities?: AbilityInfo[];
}

interface AttackInfo {
  name: string;
  cost: CardType[];
  damage: number;
  text: string;
}

interface AbilityInfo {
  name: string;
  text: string;
}
```

### DeckIssue

```typescript
interface DeckIssue {
  code: DeckIssueCode;
  message: string;
  cards?: string[];  // Related card names
}

type DeckIssueCode =
  | 'WRONG_SIZE'           // Not exactly 60 cards
  | 'NO_BASIC_POKEMON'     // No Basic Pokemon
  | 'TOO_MANY_COPIES'      // More than 4 copies of a card
  | 'TOO_MANY_ACE_SPEC'    // More than 1 ACE SPEC
  | 'TOO_MANY_RADIANT'     // More than 1 Radiant Pokemon
  | 'TOO_MANY_PRISM_STAR'  // More than 1 of same Prism Star
  | 'TOO_MANY_STAR'        // More than 1 STAR card
  | 'PROFESSOR_CONFLICT'   // Mixed Professor variants
  | 'BOSS_CONFLICT'        // Mixed Lysandre/Boss's Orders
  | 'FORMAT_ILLEGAL'       // Card not legal in format
  | 'CARD_BANNED'          // Card is banned in format
  | 'UNKNOWN_CARD';        // Card not found in catalog

```

### Enums

```typescript
enum SuperType {
  POKEMON = 'POKEMON',
  TRAINER = 'TRAINER',
  ENERGY = 'ENERGY'
}

enum CardType {
  COLORLESS = 'COLORLESS',
  GRASS = 'GRASS',
  FIRE = 'FIRE',
  WATER = 'WATER',
  LIGHTNING = 'LIGHTNING',
  PSYCHIC = 'PSYCHIC',
  FIGHTING = 'FIGHTING',
  DARK = 'DARK',
  METAL = 'METAL',
  FAIRY = 'FAIRY',
  DRAGON = 'DRAGON'
}

enum Stage {
  BASIC = 'BASIC',
  STAGE_1 = 'STAGE_1',
  STAGE_2 = 'STAGE_2',
  VMAX = 'VMAX',
  VSTAR = 'VSTAR',
  // ... other stages
}

enum TrainerType {
  ITEM = 'ITEM',
  SUPPORTER = 'SUPPORTER',
  STADIUM = 'STADIUM',
  TOOL = 'TOOL'
}

enum EnergyType {
  BASIC = 'BASIC',
  SPECIAL = 'SPECIAL'
}

enum Format {
  STANDARD = 'STANDARD',
  EXPANDED = 'EXPANDED',
  UNLIMITED = 'UNLIMITED',
  GLC = 'GLC'
  // ... other formats
}
```

---

## Integration Example

```javascript
// Wait for simulator to be ready
window.addEventListener('message', (event) => {
  const { type, payload } = event.data;
  
  switch (type) {
    case 'ready':
      console.log('Simulator ready:', payload.version);
      // Request card catalog for deck builder
      simulator.postMessage({ type: 'getCardCatalog', payload: {} }, '*');
      break;
      
    case 'cardCatalog':
      // Store cards for deck building UI
      window.cardCatalog = payload;
      break;
      
    case 'deckValidation':
      if (!payload.valid) {
        console.warn('Deck issues:', payload.issues);
      }
      // Proceed anyway - outer project decides policy
      break;
      
    case 'matchStarted':
      console.log('Match started:', payload.matchId);
      break;
      
    case 'matchEnded':
      console.log('Match ended:', payload.result);
      // Transfer control back to outer experience
      hideSimulator();
      handleMatchResult(payload);
      break;
      
    case 'matchError':
      console.error('Match error:', payload.error);
      hideSimulator();
      break;
  }
});

// Start a match
function startBotMatch(playerDeck, botDeck) {
  simulator.postMessage({
    type: 'startMatch',
    payload: {
      playerDeck: { cards: playerDeck, name: 'My Deck' },
      botDeck: { cards: botDeck, name: 'Gym Leader' },
      settings: { format: 'STANDARD', botDifficulty: 'medium' }
    }
  }, '*');
}
```

---

## Security Considerations

- Always verify `event.origin` in production to ensure messages come from trusted sources
- The simulator should validate all incoming deck/configuration data
- Consider using a specific `targetOrigin` instead of `'*'` for production deployments

---

## Future Extensions

The following may be added in future versions:

- `getMatchReplay` - Request replay data for a completed match
- `getMatchStats` - Request detailed statistics (damage dealt, cards played, etc.)
- `pauseMatch` / `resumeMatch` - Match pause controls
- `saveMatchState` / `loadMatchState` - State persistence for resume
- `setPlayerAvatar` - Custom avatar/name for player
- Card artwork variants selection
