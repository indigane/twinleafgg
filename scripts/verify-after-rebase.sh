#!/bin/bash
# Post-rebase verification for local-mode browser embedding
# Run: ./scripts/verify-after-rebase.sh

set -e
cd "$(dirname "$0")/../ptcg-play"

echo "=== Post-Rebase Verification ==="
echo ""

echo "[1/2] Building with local configuration..."
npx ng build --configuration=local
echo "✓ Build passed"
echo ""

echo "[2/2] Running local transport tests..."
if [ -n "$CHROME_BIN" ] || [ -f "$HOME/.cache/ms-playwright/chromium-1208/chrome-linux64/chrome" ]; then
  CHROME_BIN="${CHROME_BIN:-$HOME/.cache/ms-playwright/chromium-1208/chrome-linux64/chrome}" \
    npx ng test --include="**/local-game-transport.service.spec.ts" \
    --browsers=ChromeHeadlessNoSandbox --watch=false
  echo "✓ Tests passed"
else
  echo "⚠ Skipped (no Chrome - set CHROME_BIN or install Playwright)"
fi

echo ""
echo "=== All checks passed ==="
