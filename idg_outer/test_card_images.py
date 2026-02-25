#!/usr/bin/env python3
"""
Playwright test for card images URL configuration feature.
Run with: python idg_outer/test_card_images.py
"""

from playwright.sync_api import sync_playwright

BASE_URL = "http://localhost:8080/"


def test_config_section_visible(page):
    """Config section is visible on page load."""
    page.goto(BASE_URL)

    assert page.locator(".config-section").is_visible()
    assert page.locator("#card-images-url").is_visible()
    assert page.locator("#btn-set-images").is_visible()


def test_error_for_empty_url(page):
    """Shows error for empty URL."""
    page.goto(BASE_URL)
    page.wait_for_selector(".status-bar.ready", timeout=15000)

    page.click("#btn-set-images")

    status_text = page.locator("#images-status").text_content()
    assert status_text == "Please enter a URL"

    status_class = page.locator("#images-status").get_attribute("class")
    assert "error" in status_class


def test_error_for_invalid_url(page):
    """Shows error for invalid URL format."""
    page.goto(BASE_URL)
    page.wait_for_selector(".status-bar.ready", timeout=15000)

    page.fill("#card-images-url", "not-a-valid-url")
    page.click("#btn-set-images")

    status_text = page.locator("#images-status").text_content()
    assert status_text == "Invalid URL format"


def test_saves_url_to_localstorage(page):
    """Saves URL to localStorage."""
    page.goto(BASE_URL)
    page.wait_for_selector(".status-bar.ready", timeout=15000)

    test_url = "https://example.com/test-images.json"
    page.fill("#card-images-url", test_url)
    page.click("#btn-set-images")

    saved_url = page.evaluate("() => localStorage.getItem('outerApp_cardImagesUrl')")
    assert saved_url == test_url


def test_loads_saved_url_on_page_load(page):
    """Loads saved URL from localStorage on page load."""
    test_url = "https://example.com/saved-images.json"

    page.goto(BASE_URL)
    page.evaluate(f"() => localStorage.setItem('outerApp_cardImagesUrl', '{test_url}')")

    page.reload()

    input_value = page.locator("#card-images-url").input_value()
    assert input_value == test_url


def test_shows_status_when_setting_url(page):
    """Shows status when setting URL."""
    page.goto(BASE_URL)
    page.wait_for_selector(".status-bar.ready", timeout=15000)

    test_url = "https://example.com/card-images.json"
    page.fill("#card-images-url", test_url)
    page.click("#btn-set-images")

    # Just check that the status shows something (loading or error for fetch fail)
    status_text = page.locator("#images-status").text_content()
    assert len(status_text) > 0


def run_tests():
    tests = [
        ("config section is visible on page load", test_config_section_visible),
        ("shows error for empty URL", test_error_for_empty_url),
        ("shows error for invalid URL format", test_error_for_invalid_url),
        ("saves URL to localStorage", test_saves_url_to_localstorage),
        (
            "loads saved URL from localStorage on page load",
            test_loads_saved_url_on_page_load,
        ),
        ("shows status when setting URL", test_shows_status_when_setting_url),
    ]

    passed = 0
    failed = 0

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        context = browser.new_context()
        page = context.new_page()

        for name, test_fn in tests:
            try:
                test_fn(page)
                print(f"✓ {name}")
                passed += 1
            except Exception as e:
                print(f"✗ {name}")
                print(f"  Error: {e}")
                failed += 1

        browser.close()

    print(f"\n{passed} passed, {failed} failed")
    return failed == 0


if __name__ == "__main__":
    import sys

    success = run_tests()
    sys.exit(0 if success else 1)
