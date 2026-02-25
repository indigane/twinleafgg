/**
 * Outer App - Pokemon TCG Battle Demo
 * 
 * This vanilla JS app demonstrates integration with the browser-based TCG simulator
 * via the postMessage API.
 */

// =============================================================================
// Configuration
// =============================================================================

// Simulator URL (relative to this page's origin)
// Note: We load the simulator root and it auto-detects iframe embedding
const SIMULATOR_URL = '/simulator/?transport=local';

// =============================================================================
// Starter Deck Definitions
// =============================================================================

// These are valid 60-card decks using cards from the Scarlet & Violet base set
// Card format is: "Name SET" (no numbers)
const STARTER_DECKS = {
  lightning: {
    name: 'Electric Storm',
    cards: [
      // Pokemon (8) - Basic Lightning types
      'Magnemite SVI', 'Magnemite SVI', 'Magnemite SVI', 'Magnemite SVI',
      'Mareep SVI', 'Mareep SVI', 'Mareep SVI', 'Mareep SVI',
      // Energy (32)
      ...Array(32).fill('Lightning Energy SVE'),
      // Trainers (20)
      'Potion SVI', 'Potion SVI', 'Potion SVI', 'Potion SVI',
      'Poké Ball SVI', 'Poké Ball SVI', 'Poké Ball SVI', 'Poké Ball SVI',
      'Switch SVI', 'Switch SVI', 'Switch SVI', 'Switch SVI',
      'Nemona SVI', 'Nemona SVI', 'Nemona SVI', 'Nemona SVI',
      'Energy Search SVI', 'Energy Search SVI', 'Energy Search SVI', 'Energy Search SVI'
    ]
  },
  
  fire: {
    name: 'Inferno Blaze',
    cards: [
      // Pokemon (8) - Basic Fire types
      'Charcadet SVI', 'Charcadet SVI', 'Charcadet SVI', 'Charcadet SVI',
      'Growlithe SVI', 'Growlithe SVI', 'Growlithe SVI', 'Growlithe SVI',
      // Energy (32)
      ...Array(32).fill('Fire Energy SVE'),
      // Trainers (20)
      'Potion SVI', 'Potion SVI', 'Potion SVI', 'Potion SVI',
      'Poké Ball SVI', 'Poké Ball SVI', 'Poké Ball SVI', 'Poké Ball SVI',
      'Switch SVI', 'Switch SVI', 'Switch SVI', 'Switch SVI',
      'Nemona SVI', 'Nemona SVI', 'Nemona SVI', 'Nemona SVI',
      'Energy Search SVI', 'Energy Search SVI', 'Energy Search SVI', 'Energy Search SVI'
    ]
  },
  
  water: {
    name: 'Ocean Surge',
    cards: [
      // Pokemon (8) - Basic Water types
      'Magikarp SVI', 'Magikarp SVI', 'Magikarp SVI', 'Magikarp SVI',
      'Dondozo SVI', 'Dondozo SVI', 'Dondozo SVI', 'Dondozo SVI',
      // Energy (32)
      ...Array(32).fill('Water Energy SVE'),
      // Trainers (20)
      'Potion SVI', 'Potion SVI', 'Potion SVI', 'Potion SVI',
      'Poké Ball SVI', 'Poké Ball SVI', 'Poké Ball SVI', 'Poké Ball SVI',
      'Switch SVI', 'Switch SVI', 'Switch SVI', 'Switch SVI',
      'Nemona SVI', 'Nemona SVI', 'Nemona SVI', 'Nemona SVI',
      'Energy Search SVI', 'Energy Search SVI', 'Energy Search SVI', 'Energy Search SVI'
    ]
  }
};

// Bot deck (same for all matches in this demo)
const BOT_DECK = {
  name: 'Gym Leader',
  cards: STARTER_DECKS.lightning.cards // Bot uses Lightning deck
};

// =============================================================================
// State
// =============================================================================

let selectedDeck = null;
let simulatorReady = false;
let currentMatchId = null;

// =============================================================================
// DOM Elements
// =============================================================================

const viewSelect = document.getElementById('view-select');
const viewSimulator = document.getElementById('view-simulator');
const viewResult = document.getElementById('view-result');
const simulatorIframe = document.getElementById('simulator-iframe');
const startButton = document.getElementById('btn-start');
const statusBar = document.getElementById('status-bar');
const resultCard = document.getElementById('result-card');
const resultIcon = document.getElementById('result-icon');
const resultTitle = document.getElementById('result-title');
const resultReason = document.getElementById('result-reason');
const deckCards = document.querySelectorAll('.deck-card');
const cardImagesUrlInput = document.getElementById('card-images-url');
const setImagesButton = document.getElementById('btn-set-images');
const imagesStatus = document.getElementById('images-status');

// =============================================================================
// View Management
// =============================================================================

function showView(viewId) {
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  document.getElementById(viewId).classList.add('active');
}

function showDeckSelection() {
  selectedDeck = null;
  deckCards.forEach(card => card.classList.remove('selected'));
  startButton.disabled = true;
  startButton.textContent = 'Select a Deck to Battle';
  showView('view-select');
}

function showSimulator() {
  showView('view-simulator');
}

function showResult(result, reason) {
  // Set result card style
  resultCard.className = 'result-card ' + result;
  
  // Set icon
  const icons = { win: '🏆', loss: '😢', draw: '🤝' };
  resultIcon.textContent = icons[result] || '❓';
  
  // Set title
  const titles = { win: 'Victory!', loss: 'Defeat', draw: 'Draw!' };
  resultTitle.textContent = titles[result] || 'Match Complete';
  
  // Set reason
  const reasons = {
    knockout: 'All opponent Pokemon were knocked out!',
    prizes: 'All prize cards were taken!',
    deckout: 'Opponent ran out of cards to draw!',
    concede: 'Opponent conceded the match!',
    player_concede: 'You conceded the match.',
    player_deckout: 'You ran out of cards to draw.',
    player_knockout: 'All your Pokemon were knocked out.',
    timeout: 'Opponent ran out of time!',
    player_timeout: 'You ran out of time.'
  };
  resultReason.textContent = reasons[reason] || 'The match has ended.';
  
  showView('view-result');
}

// =============================================================================
// Status Updates
// =============================================================================

function setStatus(message, type = '') {
  statusBar.textContent = message;
  statusBar.className = 'status-bar ' + type;
}

// =============================================================================
// Deck Selection
// =============================================================================

deckCards.forEach(card => {
  card.addEventListener('click', () => {
    // Deselect all
    deckCards.forEach(c => c.classList.remove('selected'));
    
    // Select this one
    card.classList.add('selected');
    selectedDeck = card.dataset.deck;
    
    // Enable start button
    startButton.disabled = false;
    startButton.textContent = `Battle with ${STARTER_DECKS[selectedDeck].name}!`;
  });
});

// =============================================================================
// Card Images URL Configuration
// =============================================================================

const CARD_IMAGES_URL_KEY = 'outerApp_cardImagesUrl';

function loadSavedCardImagesUrl() {
  const savedUrl = localStorage.getItem(CARD_IMAGES_URL_KEY);
  if (savedUrl) {
    cardImagesUrlInput.value = savedUrl;
  }
}

function setCardImagesStatus(message, type) {
  imagesStatus.textContent = message;
  imagesStatus.className = 'config-status ' + type;
}

function handleSetCardImagesUrl() {
  const url = cardImagesUrlInput.value.trim();
  
  if (!url) {
    setCardImagesStatus('Please enter a URL', 'error');
    return;
  }
  
  // Basic URL validation
  try {
    new URL(url);
  } catch (e) {
    setCardImagesStatus('Invalid URL format', 'error');
    return;
  }
  
  if (!simulatorReady) {
    setCardImagesStatus('Simulator not ready yet', 'error');
    return;
  }
  
  setCardImagesStatus('Loading...', 'loading');
  setImagesButton.disabled = true;
  
  // Save URL to localStorage (for outer app persistence)
  localStorage.setItem(CARD_IMAGES_URL_KEY, url);
  
  // Send to simulator
  sendToSimulator({
    type: 'setCardImagesUrl',
    payload: { url }
  });
}

setImagesButton.addEventListener('click', handleSetCardImagesUrl);

// Allow pressing Enter to submit
cardImagesUrlInput.addEventListener('keypress', (e) => {
  if (e.key === 'Enter') {
    handleSetCardImagesUrl();
  }
});

// =============================================================================
// Simulator Communication
// =============================================================================

function initializeSimulator() {
  // Load the simulator iframe
  simulatorIframe.src = SIMULATOR_URL;
  setStatus('Loading simulator...', '');
}

function sendToSimulator(message) {
  if (simulatorIframe.contentWindow) {
    simulatorIframe.contentWindow.postMessage(message, '*');
  }
}

function startMatch() {
  if (!selectedDeck || !simulatorReady) {
    console.error('Cannot start match: deck not selected or simulator not ready');
    return;
  }
  
  const deck = STARTER_DECKS[selectedDeck];
  
  setStatus('Starting match...', '');
  showSimulator();
  
  // Send start match message to simulator
  sendToSimulator({
    type: 'startMatch',
    payload: {
      playerDeck: {
        cards: deck.cards,
        name: deck.name
      },
      botDeck: {
        cards: BOT_DECK.cards,
        name: BOT_DECK.name
      },
      settings: {
        format: 'STANDARD',
        botDifficulty: 'medium'
      }
    }
  });
}

// Handle messages from simulator
window.addEventListener('message', (event) => {
  const message = event.data;
  
  if (!message || typeof message.type !== 'string') {
    return;
  }
  
  console.log('[Outer App] Received message:', message.type, message.payload);
  
  switch (message.type) {
    case 'ready':
      simulatorReady = true;
      setStatus('Simulator ready (v' + message.payload.version + ')', 'ready');
      break;
      
    case 'matchStarted':
      currentMatchId = message.payload.matchId;
      setStatus('Match in progress...', 'ready');
      break;
      
    case 'matchEnded':
      currentMatchId = null;
      setStatus('Match complete!', 'ready');
      showResult(message.payload.result, message.payload.reason);
      break;
      
    case 'matchError':
      currentMatchId = null;
      setStatus('Error: ' + message.payload.error, 'error');
      alert('Match Error: ' + message.payload.error);
      showDeckSelection();
      break;
      
    case 'cardCatalog':
      console.log('Received card catalog:', message.payload.cards.length, 'cards');
      break;
      
    case 'deckValidation':
      console.log('Deck validation:', message.payload);
      break;
      
    case 'cardImagesSet':
      setImagesButton.disabled = false;
      setCardImagesStatus('Card images loaded successfully', 'success');
      break;
      
    case 'cardImagesError':
      setImagesButton.disabled = false;
      setCardImagesStatus('Error: ' + message.payload.error, 'error');
      break;
  }
});

// =============================================================================
// Event Handlers
// =============================================================================

startButton.addEventListener('click', startMatch);

// =============================================================================
// Initialize
// =============================================================================

// Load saved card images URL
loadSavedCardImagesUrl();

// Load simulator on page load
initializeSimulator();
