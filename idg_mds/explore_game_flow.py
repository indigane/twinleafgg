#!/usr/bin/env python3
"""
explore_game_flow.py - End-to-end test for local game flow

Starts a local bot match via Playwright and plays through several turns,
handling prompts automatically. Useful for validating that the full game
loop works (setup, turns, bot AI, attacks).

Prerequisites:
  - Angular dev server running at http://localhost:4200
  - Python playwright installed (pip install playwright)

Usage:
  python3 idg_mds/explore_game_flow.py

Expected output:
  - Game progresses through Turn 1, 2, 3+
  - Bot takes actions (draw, play cards, attack)
  - "Can end turn" indicates player can take actions
"""

import re
import time
from playwright.sync_api import sync_playwright


def handle_prompts(page, max_iterations=20):
    """Handle any game prompts that appear."""
    for _ in range(max_iterations):
        time.sleep(0.5)

        try:
            prompt_text = page.locator("ptcg-prompt").first.inner_text()
        except:
            prompt_text = ""

        if not prompt_text.strip():
            return True

        # Handle different prompt types
        if "Would you like to go first" in prompt_text:
            page.locator('button:has-text("Yes")').first.click()
        elif "Choose Active and Benched" in prompt_text:
            card = page.locator("ptcg-prompt ptcg-card").first
            if card.count() > 0:
                card.click()
                time.sleep(0.2)
            ok_btn = page.locator('ptcg-prompt button:has-text("OK"):not([disabled])')
            if ok_btn.count() > 0:
                ok_btn.click()
        else:
            # Try OK button for any other prompt
            ok_btn = page.locator('ptcg-prompt button:has-text("OK"):not([disabled])')
            if ok_btn.count() > 0:
                ok_btn.click()
            else:
                # Try Yes button
                yes_btn = page.locator('ptcg-prompt button:has-text("Yes")')
                if yes_btn.count() > 0:
                    yes_btn.first.click()

    return False


def main():
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page()

        errors = []
        page.on(
            "console",
            lambda msg: errors.append(f"CONSOLE ERROR: {msg.text}")
            if msg.type == "error"
            else None,
        )
        page.on("pageerror", lambda err: errors.append(f"PAGE ERROR: {err.message}"))

        print("=== Starting a local game ===")
        page.goto(
            "http://localhost:4200/games?transport=local",
            wait_until="networkidle",
            timeout=60000,
        )

        page.locator('button:has-text("Start Local Bot Match")').first.click()
        page.wait_for_url("**/table/**", timeout=10000)
        time.sleep(2)

        print("Handling setup prompts...")
        handle_prompts(page, 30)

        # Get initial state
        body_text = page.inner_text("body")
        turn_match = re.search(r"Turn (\d+)", body_text)
        print(f"\n=== Turn {turn_match.group(1) if turn_match else '?'} ===")

        # End turn
        print("Ending turn...")
        end_turn_btn = page.locator('button:has-text("End your turn"):not([disabled])')
        if end_turn_btn.count() > 0:
            end_turn_btn.click()
            time.sleep(1)

            # Handle end turn confirmation
            confirm_yes = page.locator('button:has-text("Yes")')
            if confirm_yes.count() > 0:
                confirm_yes.first.click()
            time.sleep(2)

            # Handle any prompts that come up
            handle_prompts(page, 20)

        # Check state after ending turn
        body_text = page.inner_text("body")
        turn_match = re.search(r"Turn (\d+)", body_text)
        print(
            f"\n=== Turn {turn_match.group(1) if turn_match else '?'} (after ending) ==="
        )

        # Wait for bot turn
        print("Waiting for bot turn...")
        time.sleep(3)
        handle_prompts(page, 20)

        # Check state after bot turn
        body_text = page.inner_text("body")
        turn_match = re.search(r"Turn (\d+)", body_text)
        print(
            f"\n=== Turn {turn_match.group(1) if turn_match else '?'} (after bot) ==="
        )

        # Print game log
        log_messages = re.findall(r"\[\d+:\d+:\d+ [AP]M\][^\[]+", body_text)
        print("\n=== Game log ===")
        for msg in log_messages[-20:]:
            print(msg.strip())

        # Check if it's player's turn again
        can_end_turn = (
            page.locator('button:has-text("End your turn"):not([disabled])').count() > 0
        )
        print(f"\nCan end turn (player's turn?): {can_end_turn}")

        # Check for game finished
        if "FINISHED" in body_text or "Winner" in body_text:
            print("\n*** GAME ENDED ***")

        if errors:
            print("\n=== ERRORS ===")
            for e in errors:
                print(e)

        browser.close()
        print("\n=== Done ===")


if __name__ == "__main__":
    main()
