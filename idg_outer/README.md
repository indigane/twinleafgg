# Outer App Demo

This is a sample "outer project" that demonstrates integration with the browser-based TCG simulator via iframe embedding and postMessage API.

## Quick Start

From the repository root:

```bash
# Build the simulator and copy to outer project
make outer-build

# Serve the outer project (http://localhost:8080)
make outer-serve
```

Then open http://localhost:8080 in your browser.

## How It Works

1. **Deck Selection**: Choose from three starter decks (Lightning, Fire, or Water)
2. **Match Start**: Click "Battle" to start a match against the AI
3. **Gameplay**: The TCG simulator runs in an iframe
4. **Result**: When the match ends, control returns to the outer app with win/loss/draw result

## Project Structure

```
idg_outer/
├── index.html      # Main HTML page
├── app.js          # Application logic and postMessage handling
├── serve.py        # Python server with SPA routing support
└── simulator/      # Built simulator files (created by make outer-build)
```

## Integration API

The outer app communicates with the simulator via `postMessage`. Key message types:

### Outer → Simulator

- `startMatch` - Start a match with deck configurations
- `getCardCatalog` - Request available cards for deck building
- `validateDeck` - Validate a deck before playing

### Simulator → Outer

- `ready` - Simulator is initialized and ready
- `matchStarted` - Match has begun
- `matchEnded` - Match completed with result (win/loss/draw)
- `cardCatalog` - Response with card/set data
- `deckValidation` - Response with validation results

See `idg_mds/INTEGRATION.md` for full API documentation.

## Starter Decks

The demo includes three 60-card starter decks using cards from Scarlet & Violet:

| Deck | Type | Pokemon |
|------|------|---------|
| Electric Storm | Lightning | Magnemite, Mareep |
| Inferno Blaze | Fire | Charcadet, Growlithe |
| Ocean Surge | Water | Magikarp, Dondozo |

## Extending

To integrate with your own project:

1. Copy the `simulator/` directory to your web server
2. Embed via iframe: `<iframe src="/simulator/?transport=local"></iframe>`
3. Handle postMessage events (see `app.js` for example)
4. Send `startMatch` with your custom deck configurations
