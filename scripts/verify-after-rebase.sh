#!/bin/bash
# Post-rebase verification script for local-mode browser embedding
#
# Run this after rebasing against upstream to detect:
# 1. TypeScript compilation errors
# 2. GameTransport interface drift (SocketService has new methods not in interface)
# 3. Local transport contract violations
# 4. Build failures
#
# Usage: ./scripts/verify-after-rebase.sh
#
# Exit codes:
#   0 - All checks passed
#   1 - TypeScript compilation failed
#   2 - Transport interface sync check failed
#   3 - Contract tests failed
#   4 - Build failed

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo "========================================"
echo "Post-Rebase Verification Script"
echo "========================================"
echo ""

cd "$PROJECT_ROOT/ptcg-play"

# Step 1: TypeScript compilation check
echo -e "${YELLOW}[1/4] TypeScript compilation check...${NC}"
if npx tsc --noEmit 2>&1; then
    echo -e "${GREEN}✓ TypeScript compilation passed${NC}"
else
    echo -e "${RED}✗ TypeScript compilation failed${NC}"
    echo ""
    echo "This usually means:"
    echo "  - Upstream changed an interface that local code depends on"
    echo "  - A type mismatch was introduced during rebase"
    echo ""
    echo "Check the errors above and update local code to match upstream changes."
    exit 1
fi
echo ""

# Step 2: Transport interface sync check
echo -e "${YELLOW}[2/4] GameTransport interface sync check...${NC}"
# The sync check file should be imported in api.module.ts and will cause
# compile errors if SocketService has methods not covered by GameTransport.
# We already checked this in step 1, but let's explicitly verify the file exists.
SYNC_CHECK_FILE="src/app/api/game-transport.sync-check.ts"
if [ -f "$SYNC_CHECK_FILE" ]; then
    echo -e "${GREEN}✓ Transport interface sync check file exists${NC}"
    echo "  (Compile-time assertions are verified in step 1)"
else
    echo -e "${RED}✗ Transport interface sync check file missing${NC}"
    echo ""
    echo "Expected file: $SYNC_CHECK_FILE"
    echo "This file provides compile-time verification that GameTransport"
    echo "interface covers all SocketService methods."
    exit 2
fi
echo ""

# Step 3: Local transport contract tests
echo -e "${YELLOW}[3/4] Local transport contract tests...${NC}"

# Check if Chrome is available
if [ -n "$CHROME_BIN" ]; then
    CHROME_PATH="$CHROME_BIN"
elif [ -f "$HOME/.cache/ms-playwright/chromium-1208/chrome-linux64/chrome" ]; then
    CHROME_PATH="$HOME/.cache/ms-playwright/chromium-1208/chrome-linux64/chrome"
else
    echo -e "${YELLOW}⚠ Chrome not found, skipping browser tests${NC}"
    echo "  Set CHROME_BIN environment variable or install Playwright browsers"
    CHROME_PATH=""
fi

if [ -n "$CHROME_PATH" ]; then
    if CHROME_BIN="$CHROME_PATH" npx ng test \
        --include="**/local-game-transport.service.spec.ts" \
        --browsers=ChromeHeadlessNoSandbox \
        --watch=false 2>&1; then
        echo -e "${GREEN}✓ Local transport contract tests passed${NC}"
    else
        echo -e "${RED}✗ Local transport contract tests failed${NC}"
        echo ""
        echo "This usually means:"
        echo "  - Response shapes from local transport don't match expected contracts"
        echo "  - Event emission patterns have changed"
        echo "  - GameTransport interface compliance issues"
        echo ""
        echo "Review the test failures and update either:"
        echo "  - The local transport implementation to match new contracts"
        echo "  - The tests if the contract changes are intentional"
        exit 3
    fi
else
    echo "  Skipped (no browser available)"
fi
echo ""

# Step 4: Build check
echo -e "${YELLOW}[4/4] Angular build check...${NC}"
if npx ng build --configuration=local 2>&1 | tee /tmp/ng-build-output.txt | tail -20; then
    # Check for actual errors (not just warnings)
    if grep -q "Error:" /tmp/ng-build-output.txt; then
        echo -e "${RED}✗ Build failed with errors${NC}"
        exit 4
    fi
    echo -e "${GREEN}✓ Build completed successfully${NC}"
else
    echo -e "${RED}✗ Build failed${NC}"
    exit 4
fi
echo ""

echo "========================================"
echo -e "${GREEN}All post-rebase checks passed!${NC}"
echo "========================================"
echo ""
echo "Next steps:"
echo "  1. Run full test suite if available"
echo "  2. Manually test key local-mode flows"
echo "  3. Check for semantic drift in shared files"
echo ""
