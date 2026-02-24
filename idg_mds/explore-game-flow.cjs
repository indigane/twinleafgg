/**
 * explore-game-flow.cjs - End-to-end test for local game flow
 * 
 * Starts a local bot match via Playwright and plays through several turns,
 * handling prompts automatically. Useful for validating that the full game
 * loop works (setup, turns, bot AI, attacks).
 * 
 * Prerequisites:
 *   - Angular dev server running at http://localhost:4200
 *   - Playwright installed (npx playwright install chromium)
 * 
 * Usage:
 *   node idg_mds/explore-game-flow.cjs
 * 
 * Expected output:
 *   - Game progresses through Turn 1, 2, 3+
 *   - Bot takes actions (draw, play cards, attack)
 *   - "Can end turn" indicates player can take actions
 */
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  
  const errors = [];
  page.on('console', msg => {
    if (msg.type() === 'error') {
      errors.push('CONSOLE ERROR: ' + msg.text());
    }
  });
  page.on('pageerror', err => errors.push('PAGE ERROR: ' + err.message));
  
  // Helper to handle any prompt
  const handlePrompts = async (maxIterations = 20) => {
    for (let i = 0; i < maxIterations; i++) {
      await page.waitForTimeout(500);
      
      const promptText = await page.locator('ptcg-prompt').first().innerText().catch(() => '');
      if (!promptText.trim()) {
        return true;
      }
      
      // Handle different prompt types
      if (promptText.includes('Would you like to go first')) {
        await page.locator('button:has-text("Yes")').first().click();
      } else if (promptText.includes('Choose Active and Benched')) {
        const card = page.locator('ptcg-prompt ptcg-card').first();
        if (await card.count() > 0) {
          await card.click();
          await page.waitForTimeout(200);
        }
        const okBtn = page.locator('ptcg-prompt button:has-text("OK"):not([disabled])');
        if (await okBtn.count() > 0) {
          await okBtn.click();
        }
      } else {
        // Try OK button for any other prompt
        const okBtn = page.locator('ptcg-prompt button:has-text("OK"):not([disabled])');
        if (await okBtn.count() > 0) {
          await okBtn.click();
        } else {
          // Try Yes button
          const yesBtn = page.locator('ptcg-prompt button:has-text("Yes")');
          if (await yesBtn.count() > 0) {
            await yesBtn.first().click();
          }
        }
      }
    }
    return false;
  };
  
  console.log('=== Starting a local game ===');
  await page.goto('http://localhost:4200/games?transport=local', { waitUntil: 'networkidle', timeout: 60000 });
  
  await page.locator('button:has-text("Start Local Bot Match")').first().click();
  await page.waitForURL('**/table/**', { timeout: 10000 });
  await page.waitForTimeout(2000);
  
  console.log('Handling setup prompts...');
  await handlePrompts(30);
  
  // Get initial state
  let bodyText = await page.innerText('body');
  let turnMatch = bodyText.match(/Turn (\d+)/);
  console.log('\n=== Turn', turnMatch ? turnMatch[1] : '?', '===');
  
  // End turn
  console.log('Ending turn...');
  const endTurnBtn = page.locator('button:has-text("End your turn"):not([disabled])');
  if (await endTurnBtn.count() > 0) {
    await endTurnBtn.click();
    await page.waitForTimeout(1000);
    
    // Handle end turn confirmation
    const confirmYes = page.locator('button:has-text("Yes")');
    if (await confirmYes.count() > 0) {
      await confirmYes.first().click();
    }
    await page.waitForTimeout(2000);
    
    // Handle any prompts that come up
    await handlePrompts(20);
  }
  
  // Check state after ending turn
  bodyText = await page.innerText('body');
  turnMatch = bodyText.match(/Turn (\d+)/);
  console.log('\n=== Turn', turnMatch ? turnMatch[1] : '?', '(after ending) ===');
  
  // Wait for bot turn
  console.log('Waiting for bot turn...');
  await page.waitForTimeout(3000);
  await handlePrompts(20);
  
  // Check state after bot turn
  bodyText = await page.innerText('body');
  turnMatch = bodyText.match(/Turn (\d+)/);
  console.log('\n=== Turn', turnMatch ? turnMatch[1] : '?', '(after bot) ===');
  
  // Print game log
  const logMessages = bodyText.match(/\[\d+:\d+:\d+ [AP]M\][^\[]+/g) || [];
  console.log('\n=== Game log ===');
  logMessages.slice(-20).forEach(msg => console.log(msg.trim()));
  
  // Check if it's player's turn again
  const canEndTurn = await page.locator('button:has-text("End your turn"):not([disabled])').count() > 0;
  console.log('\nCan end turn (player\'s turn?):', canEndTurn);
  
  // Check for game finished
  if (bodyText.includes('FINISHED') || bodyText.includes('Winner')) {
    console.log('\n*** GAME ENDED ***');
  }
  
  if (errors.length > 0) {
    console.log('\n=== ERRORS ===');
    errors.forEach(e => console.log(e));
  }
  
  await browser.close();
  console.log('\n=== Done ===');
})();
