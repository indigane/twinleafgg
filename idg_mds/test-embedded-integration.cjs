/**
 * test-embedded-integration.cjs - End-to-end test for embedded/iframe integration
 * 
 * Tests the postMessage API for card catalog, deck validation, and match lifecycle.
 * Uses a wrapper page that embeds the simulator in an iframe (real embedding scenario).
 * 
 * Prerequisites:
 *   - Angular dev server running at http://localhost:4200
 *   - Playwright installed (npx playwright install chromium)
 * 
 * Usage:
 *   node idg_mds/test-embedded-integration.cjs
 */
const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');

// Sample starter deck for testing - uses actual card names from SVI/SVE sets
const SAMPLE_DECK = [
  // Pokemon (12 basics from SVI set)
  ...Array(4).fill('Pawmi SVI'),
  ...Array(4).fill('Magnemite SVI'),
  ...Array(4).fill('Mareep SVI'),
  // Trainers (20)
  ...Array(4).fill('Potion SVI'),
  ...Array(4).fill('Pokemon Catcher SVI'),
  ...Array(4).fill('Switch SVI'),
  ...Array(4).fill('Nest Ball SVI'),
  ...Array(4).fill('Energy Retrieval SVI'),
  // Energy (28 - note: SVE set, not SVI)
  ...Array(28).fill('Lightning Energy SVE')
];

const DECK_TOO_SMALL = [
  ...Array(4).fill('Pawmi SVI'),
  ...Array(4).fill('Lightning Energy SVE'),
  // Only 8 cards - should fail
];

// Wrapper HTML that embeds the simulator in an iframe
const WRAPPER_HTML = `<!DOCTYPE html>
<html>
<head><title>Test Wrapper</title></head>
<body>
  <iframe id="simulator" src="http://localhost:4200/embed?transport=local" style="width:100%;height:100vh;border:none;"></iframe>
  <script>
    window.receivedMessages = [];
    window.addEventListener('message', (event) => {
      if (event.data && event.data.type) {
        window.receivedMessages.push(event.data);
      }
    });
    window.sendToSimulator = (msg) => {
      document.getElementById('simulator').contentWindow.postMessage(msg, '*');
    };
  </script>
</body>
</html>`;

(async () => {
  console.log('=== Embedded Integration Test ===\n');
  
  // Start a simple HTTP server to serve the wrapper page
  const server = http.createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/html' });
    res.end(WRAPPER_HTML);
  });
  await new Promise(resolve => server.listen(3333, resolve));
  console.log('Wrapper server started on http://localhost:3333\n');
  
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();
  
  const errors = [];
  
  page.on('console', msg => {
    const text = msg.text();
    if (msg.type() === 'error' && !text.includes('favicon')) {
      errors.push('CONSOLE ERROR: ' + text);
    }
  });
  page.on('pageerror', err => errors.push('PAGE ERROR: ' + err.message));
  
  // Helper to get received messages
  const getMessages = async () => {
    return await page.evaluate(() => window.receivedMessages);
  };
  
  // Helper to clear messages
  const clearMessages = async () => {
    await page.evaluate(() => { window.receivedMessages = []; });
  };
  
  // Helper to wait for a specific message type
  const waitForMessage = async (type, timeout = 15000) => {
    const start = Date.now();
    while (Date.now() - start < timeout) {
      const messages = await getMessages();
      const msg = messages.find(m => m.type === type);
      if (msg) {
        // Remove from array
        await page.evaluate((t) => {
          const idx = window.receivedMessages.findIndex(m => m.type === t);
          if (idx >= 0) window.receivedMessages.splice(idx, 1);
        }, type);
        return msg;
      }
      await page.waitForTimeout(200);
    }
    throw new Error(`Timeout waiting for message: ${type}`);
  };
  
  // Helper to send a message to the simulator iframe
  const sendMessage = async (message) => {
    await page.evaluate((msg) => {
      window.sendToSimulator(msg);
    }, message);
  };

  let testsPassed = 0;
  let testsFailed = 0;
  
  const test = async (name, fn) => {
    process.stdout.write(`  ${name}... `);
    try {
      await fn();
      console.log('PASS');
      testsPassed++;
    } catch (err) {
      console.log('FAIL:', err.message);
      testsFailed++;
    }
  };

  // =========================================================================
  // TEST 1: Load wrapper page with iframe and receive ready message
  // =========================================================================
  console.log('--- Test Group 1: Embed Route & Ready Message ---');
  
  await test('Navigate to wrapper page', async () => {
    await page.goto('http://localhost:3333', { 
      waitUntil: 'networkidle', 
      timeout: 60000 
    });
  });
  
  await test('Iframe loads successfully', async () => {
    // Wait for iframe to be present
    await page.waitForSelector('iframe#simulator', { timeout: 5000 });
  });
  
  await test('Receive "ready" message from iframe', async () => {
    const msg = await waitForMessage('ready', 20000);
    if (!msg.payload || !msg.payload.version) {
      throw new Error('Ready message missing version');
    }
    console.log(`(version: ${msg.payload.version})`);
  });

  // =========================================================================
  // TEST 2: Card Catalog API
  // =========================================================================
  console.log('\n--- Test Group 2: Card Catalog API ---');
  
  await test('Request card catalog', async () => {
    await sendMessage({ type: 'getCardCatalog', payload: {} });
  });
  
  await test('Receive "cardCatalog" response', async () => {
    const msg = await waitForMessage('cardCatalog', 15000);
    if (!msg.payload) throw new Error('Missing payload');
    if (!Array.isArray(msg.payload.cards)) throw new Error('Missing cards array');
    if (!Array.isArray(msg.payload.sets)) throw new Error('Missing sets array');
    if (msg.payload.cards.length === 0) throw new Error('Cards array is empty');
    if (msg.payload.sets.length === 0) throw new Error('Sets array is empty');
    console.log(`(${msg.payload.cards.length} cards, ${msg.payload.sets.length} sets)`);
  });

  // =========================================================================
  // TEST 3: Deck Validation API
  // =========================================================================
  console.log('\n--- Test Group 3: Deck Validation API ---');
  
  await test('Validate valid deck', async () => {
    await sendMessage({ type: 'validateDeck', payload: { cards: SAMPLE_DECK } });
    const msg = await waitForMessage('deckValidation', 15000);
    if (!msg.payload) throw new Error('Missing payload');
    if (msg.payload.valid !== true) {
      throw new Error('Expected valid=true, got issues: ' + 
        (msg.payload.issues || []).map(i => i.message).join(', '));
    }
  });
  
  await test('Validate invalid deck (too few cards)', async () => {
    await sendMessage({ type: 'validateDeck', payload: { cards: DECK_TOO_SMALL } });
    const msg = await waitForMessage('deckValidation', 15000);
    if (!msg.payload) throw new Error('Missing payload');
    if (msg.payload.valid !== false) throw new Error('Expected valid=false');
    const wrongSizeIssue = msg.payload.issues.find(i => i.code === 'WRONG_SIZE');
    if (!wrongSizeIssue) throw new Error('Expected WRONG_SIZE issue');
  });

  // =========================================================================
  // TEST 4: Match Lifecycle
  // =========================================================================
  console.log('\n--- Test Group 4: Match Lifecycle ---');
  
  await test('Start match with valid decks', async () => {
    await sendMessage({
      type: 'startMatch',
      payload: {
        playerDeck: { cards: SAMPLE_DECK, name: 'Test Player Deck' },
        botDeck: { cards: SAMPLE_DECK, name: 'Test Bot Deck' },
        settings: { format: 'STANDARD' }
      }
    });
  });
  
  await test('Receive "matchStarted" message', async () => {
    const msg = await waitForMessage('matchStarted', 20000);
    if (!msg.payload || !msg.payload.matchId) {
      throw new Error('matchStarted missing matchId');
    }
    console.log(`(matchId: ${msg.payload.matchId})`);
  });
  
  // Get iframe for further interactions
  const iframeHandle = await page.$('iframe#simulator');
  const iframe = await iframeHandle.contentFrame();
  
  await test('Iframe navigated to game table', async () => {
    // Check the iframe's URL
    await page.waitForTimeout(3000);
    const iframeUrl = iframe.url();
    if (!iframeUrl.includes('/table/')) {
      throw new Error(`Expected /table/ in URL, got: ${iframeUrl}`);
    }
  });
  
  await test('Game board loads in iframe', async () => {
    await iframe.waitForSelector('ptcg-board', { timeout: 15000 });
  });

  // =========================================================================
  // TEST 5: Handle game prompts
  // =========================================================================
  console.log('\n--- Test Group 5: Game Setup & Play ---');
  
  const handlePromptsInIframe = async (maxIterations = 30) => {
    for (let i = 0; i < maxIterations; i++) {
      await page.waitForTimeout(500);
      
      const promptCount = await iframe.locator('ptcg-prompt').count();
      if (promptCount === 0) {
        return true;
      }
      
      const promptText = await iframe.locator('ptcg-prompt').first().innerText().catch(() => '');
      
      if (promptText.includes('Would you like to go first')) {
        const yesBtn = iframe.locator('ptcg-prompt button:has-text("Yes")').first();
        if (await yesBtn.count() > 0) await yesBtn.click();
      } else if (promptText.includes('Choose Active')) {
        const card = iframe.locator('ptcg-prompt ptcg-card').first();
        if (await card.count() > 0) {
          await card.click();
          await page.waitForTimeout(200);
        }
        const okBtn = iframe.locator('ptcg-prompt button:has-text("OK"):not([disabled])');
        if (await okBtn.count() > 0) await okBtn.click();
      } else {
        const okBtn = iframe.locator('ptcg-prompt button:has-text("OK"):not([disabled])');
        if (await okBtn.count() > 0) {
          await okBtn.click();
        } else {
          const yesBtn = iframe.locator('ptcg-prompt button:has-text("Yes")');
          if (await yesBtn.count() > 0) await yesBtn.first().click();
        }
      }
    }
    return false;
  };
  
  await test('Handle setup prompts', async () => {
    await handlePromptsInIframe(30);
  });
  
  await test('Game reaches playable state', async () => {
    await page.waitForTimeout(2000);
    const bodyText = await iframe.locator('body').innerText();
    if (!bodyText.includes('Turn')) {
      throw new Error('Turn indicator not found');
    }
    const turnMatch = bodyText.match(/Turn (\d+)/);
    if (turnMatch) {
      console.log(`(Turn ${turnMatch[1]})`);
    }
  });

  // =========================================================================
  // Summary
  // =========================================================================
  console.log('\n=== Test Summary ===');
  console.log(`Passed: ${testsPassed}`);
  console.log(`Failed: ${testsFailed}`);
  
  if (errors.length > 0) {
    console.log('\nErrors encountered:');
    errors.slice(0, 10).forEach(e => console.log('  -', e.substring(0, 200)));
  }
  
  await browser.close();
  server.close();
  
  process.exit(testsFailed > 0 ? 1 : 0);
})();
