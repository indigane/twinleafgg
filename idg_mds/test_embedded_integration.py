#!/usr/bin/env python3
"""
test_embedded_integration.py - End-to-end test for embedded/iframe integration

Tests the postMessage API for card catalog, deck validation, and match lifecycle.
Uses a wrapper page that embeds the simulator in an iframe (real embedding scenario).

Prerequisites:
  - Angular dev server running at http://localhost:4200
  - Python playwright installed (pip install playwright)

Usage:
  python3 idg_mds/test_embedded_integration.py
"""

import http.server
import socketserver
import threading
import time
import sys
import re
from playwright.sync_api import sync_playwright

# Sample starter deck for testing - uses actual card names from SVI/SVE sets
SAMPLE_DECK = (
    # Pokemon (12 basics from SVI set)
    ["Pawmi SVI"] * 4
    + ["Magnemite SVI"] * 4
    + ["Mareep SVI"] * 4
    +
    # Trainers (20)
    ["Potion SVI"] * 4
    + ["Pokemon Catcher SVI"] * 4
    + ["Switch SVI"] * 4
    + ["Nest Ball SVI"] * 4
    + ["Energy Retrieval SVI"] * 4
    +
    # Energy (28 - note: SVE set, not SVI)
    ["Lightning Energy SVE"] * 28
)

DECK_TOO_SMALL = (
    ["Pawmi SVI"] * 4 + ["Lightning Energy SVE"] * 4
    # Only 8 cards - should fail
)

# Wrapper HTML that embeds the simulator in an iframe
WRAPPER_HTML = b"""<!DOCTYPE html>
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
</html>"""


class WrapperHandler(http.server.BaseHTTPRequestHandler):
    """Simple HTTP handler that serves the wrapper HTML."""

    def do_GET(self):
        self.send_response(200)
        self.send_header("Content-Type", "text/html")
        self.end_headers()
        self.wfile.write(WRAPPER_HTML)

    def log_message(self, format, *args):
        pass  # Suppress logging


def start_wrapper_server(port=3333):
    """Start the wrapper server in a background thread."""
    server = socketserver.TCPServer(("", port), WrapperHandler)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    return server


class TestRunner:
    """Test runner for embedded integration tests."""

    def __init__(self, page):
        self.page = page
        self.iframe = None
        self.tests_passed = 0
        self.tests_failed = 0
        self.errors = []

    def get_messages(self):
        """Get all received postMessage messages."""
        return self.page.evaluate("() => window.receivedMessages")

    def clear_messages(self):
        """Clear the received messages array."""
        self.page.evaluate("() => { window.receivedMessages = []; }")

    def wait_for_message(self, msg_type, timeout=15000):
        """Wait for a specific message type and return it."""
        start = time.time()
        while (time.time() - start) * 1000 < timeout:
            messages = self.get_messages()
            for msg in messages:
                if msg.get("type") == msg_type:
                    # Remove from array
                    self.page.evaluate(
                        "(t) => { const idx = window.receivedMessages.findIndex(m => m.type === t); "
                        "if (idx >= 0) window.receivedMessages.splice(idx, 1); }",
                        msg_type,
                    )
                    return msg
            time.sleep(0.2)
        raise TimeoutError(f"Timeout waiting for message: {msg_type}")

    def send_message(self, message):
        """Send a postMessage to the simulator iframe."""
        self.page.evaluate("(msg) => window.sendToSimulator(msg)", message)

    def test(self, name, fn):
        """Run a single test and track results."""
        print(f"  {name}... ", end="", flush=True)
        try:
            result = fn()
            if result:
                print(f"PASS {result}")
            else:
                print("PASS")
            self.tests_passed += 1
        except Exception as e:
            print(f"FAIL: {e}")
            self.tests_failed += 1

    def handle_prompts_in_iframe(self, max_iterations=30):
        """Handle game setup prompts in the iframe."""
        for _ in range(max_iterations):
            time.sleep(0.5)

            prompt_count = self.iframe.locator("ptcg-prompt").count()
            if prompt_count == 0:
                return True

            try:
                prompt_text = self.iframe.locator("ptcg-prompt").first.inner_text()
            except:
                prompt_text = ""

            if "Would you like to go first" in prompt_text:
                yes_btn = self.iframe.locator(
                    'ptcg-prompt button:has-text("Yes")'
                ).first
                if yes_btn.count() > 0:
                    yes_btn.click()
            elif "Choose Active" in prompt_text:
                card = self.iframe.locator("ptcg-prompt ptcg-card").first
                if card.count() > 0:
                    card.click()
                    time.sleep(0.2)
                ok_btn = self.iframe.locator(
                    'ptcg-prompt button:has-text("OK"):not([disabled])'
                )
                if ok_btn.count() > 0:
                    ok_btn.click()
            else:
                ok_btn = self.iframe.locator(
                    'ptcg-prompt button:has-text("OK"):not([disabled])'
                )
                if ok_btn.count() > 0:
                    ok_btn.click()
                else:
                    yes_btn = self.iframe.locator('ptcg-prompt button:has-text("Yes")')
                    if yes_btn.count() > 0:
                        yes_btn.first.click()

        return False

    def run_all_tests(self):
        """Run all integration tests."""
        print("=== Embedded Integration Test ===\n")

        # =====================================================================
        # TEST 1: Load wrapper page with iframe and receive ready message
        # =====================================================================
        print("--- Test Group 1: Embed Route & Ready Message ---")

        def test_navigate():
            self.page.goto(
                "http://localhost:3333", wait_until="networkidle", timeout=60000
            )

        self.test("Navigate to wrapper page", test_navigate)

        def test_iframe_loads():
            self.page.wait_for_selector("iframe#simulator", timeout=5000)

        self.test("Iframe loads successfully", test_iframe_loads)

        def test_ready_message():
            msg = self.wait_for_message("ready", 20000)
            if not msg.get("payload") or not msg["payload"].get("version"):
                raise ValueError("Ready message missing version")
            return f"(version: {msg['payload']['version']})"

        self.test('Receive "ready" message from iframe', test_ready_message)

        # =====================================================================
        # TEST 2: Card Catalog API
        # =====================================================================
        print("\n--- Test Group 2: Card Catalog API ---")

        def test_request_catalog():
            self.send_message({"type": "getCardCatalog", "payload": {}})

        self.test("Request card catalog", test_request_catalog)

        def test_receive_catalog():
            msg = self.wait_for_message("cardCatalog", 15000)
            if not msg.get("payload"):
                raise ValueError("Missing payload")
            if not isinstance(msg["payload"].get("cards"), list):
                raise ValueError("Missing cards array")
            if not isinstance(msg["payload"].get("sets"), list):
                raise ValueError("Missing sets array")
            if len(msg["payload"]["cards"]) == 0:
                raise ValueError("Cards array is empty")
            if len(msg["payload"]["sets"]) == 0:
                raise ValueError("Sets array is empty")
            return f"({len(msg['payload']['cards'])} cards, {len(msg['payload']['sets'])} sets)"

        self.test('Receive "cardCatalog" response', test_receive_catalog)

        # =====================================================================
        # TEST 3: Deck Validation API
        # =====================================================================
        print("\n--- Test Group 3: Deck Validation API ---")

        def test_valid_deck():
            self.send_message(
                {"type": "validateDeck", "payload": {"cards": SAMPLE_DECK}}
            )
            msg = self.wait_for_message("deckValidation", 15000)
            if not msg.get("payload"):
                raise ValueError("Missing payload")
            if msg["payload"].get("valid") is not True:
                issues = msg["payload"].get("issues", [])
                issue_msgs = ", ".join(i.get("message", "") for i in issues)
                raise ValueError(f"Expected valid=true, got issues: {issue_msgs}")

        self.test("Validate valid deck", test_valid_deck)

        def test_invalid_deck():
            self.send_message(
                {"type": "validateDeck", "payload": {"cards": DECK_TOO_SMALL}}
            )
            msg = self.wait_for_message("deckValidation", 15000)
            if not msg.get("payload"):
                raise ValueError("Missing payload")
            if msg["payload"].get("valid") is not False:
                raise ValueError("Expected valid=false")
            issues = msg["payload"].get("issues", [])
            if not any(i.get("code") == "WRONG_SIZE" for i in issues):
                raise ValueError("Expected WRONG_SIZE issue")

        self.test("Validate invalid deck (too few cards)", test_invalid_deck)

        # =====================================================================
        # TEST 4: Match Lifecycle
        # =====================================================================
        print("\n--- Test Group 4: Match Lifecycle ---")

        def test_start_match():
            self.send_message(
                {
                    "type": "startMatch",
                    "payload": {
                        "playerDeck": {
                            "cards": SAMPLE_DECK,
                            "name": "Test Player Deck",
                        },
                        "botDeck": {"cards": SAMPLE_DECK, "name": "Test Bot Deck"},
                        "settings": {"format": "STANDARD"},
                    },
                }
            )

        self.test("Start match with valid decks", test_start_match)

        def test_match_started():
            msg = self.wait_for_message("matchStarted", 20000)
            if not msg.get("payload") or not msg["payload"].get("matchId"):
                raise ValueError("matchStarted missing matchId")
            return f"(matchId: {msg['payload']['matchId']})"

        self.test('Receive "matchStarted" message', test_match_started)

        # Get iframe for further interactions
        iframe_handle = self.page.query_selector("iframe#simulator")
        self.iframe = iframe_handle.content_frame()

        def test_iframe_navigated():
            time.sleep(3)
            iframe_url = self.iframe.url
            if "/table/" not in iframe_url:
                raise ValueError(f"Expected /table/ in URL, got: {iframe_url}")

        self.test("Iframe navigated to game table", test_iframe_navigated)

        def test_game_board():
            self.iframe.wait_for_selector("ptcg-board", timeout=15000)

        self.test("Game board loads in iframe", test_game_board)

        # =====================================================================
        # TEST 5: Handle game prompts
        # =====================================================================
        print("\n--- Test Group 5: Game Setup & Play ---")

        def test_handle_prompts():
            self.handle_prompts_in_iframe(30)

        self.test("Handle setup prompts", test_handle_prompts)

        def test_playable_state():
            time.sleep(2)
            body_text = self.iframe.locator("body").inner_text()
            if "Turn" not in body_text:
                raise ValueError("Turn indicator not found")
            match = re.search(r"Turn (\d+)", body_text)
            if match:
                return f"(Turn {match.group(1)})"

        self.test("Game reaches playable state", test_playable_state)

        # =====================================================================
        # Summary
        # =====================================================================
        print("\n=== Test Summary ===")
        print(f"Passed: {self.tests_passed}")
        print(f"Failed: {self.tests_failed}")

        if self.errors:
            print("\nErrors encountered:")
            for e in self.errors[:10]:
                print(f"  - {str(e)[:200]}")

        return self.tests_failed == 0


def main():
    print("Starting wrapper server...")
    server = start_wrapper_server(3333)
    print("Wrapper server started on http://localhost:3333\n")

    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True)
            context = browser.new_context()
            page = context.new_page()

            # Track console errors
            errors = []
            page.on(
                "console",
                lambda msg: errors.append(f"CONSOLE ERROR: {msg.text}")
                if msg.type == "error" and "favicon" not in msg.text
                else None,
            )
            page.on(
                "pageerror", lambda err: errors.append(f"PAGE ERROR: {err.message}")
            )

            runner = TestRunner(page)
            runner.errors = errors
            success = runner.run_all_tests()

            browser.close()

            sys.exit(0 if success else 1)
    finally:
        server.shutdown()


if __name__ == "__main__":
    main()
