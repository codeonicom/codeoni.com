"""Plays the real game with the browser bot, in a hidden browser, and prints the score of every game.

    ../.venv/bin/python tests/play_live.py --games 3
    ../.venv/bin/python tests/play_live.py --speed 1 --size 2 --count 1

It adds dist/snake-bot.js to the page the way a person would, and presses the
panel's own Start button. The apples are counted twice, once by the bot and once
by the game's own score, and both are printed.
"""

import argparse
import base64
import json
import sys
import time
from pathlib import Path

BROWSER = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BROWSER.parent))

from snakebot.game import Game  # noqa: E402

LONGEST_GAME = 40 * 60  # seconds


def choose_settings(page, choices):
    """Presses the pictures in the game's Settings, such as speed_01. Those not given stay as they are."""
    page.get_by_text("Settings", exact=True).first.click()
    page.wait_for_timeout(800)
    for name, number in choices.items():
        # A see-through layer lies over the pictures and takes the clicks, so Playwright is told not to mind it.
        page.locator('img[src*="/%s_%02d.png"]:visible' % (name, number)).first.click(force=True)
        page.wait_for_timeout(200)


def start_the_bot(page):
    page.locator("#snake-bot-panel button").click()


def wait_until_over(page):
    """Waits for the game to end, and says once a minute how it is going. Returns how many seconds it took."""
    began = time.time()
    minutes = 0
    while page.evaluate("snakeBot.bot.running"):
        if time.time() - began > LONGEST_GAME:
            page.keyboard.press("Escape")
        if time.time() - began > (minutes + 1) * 60:
            minutes += 1
            print("  after %d minutes: %d apples" % (minutes, page.evaluate("snakeBot.bot.eaten")), flush=True)
        time.sleep(1)
    return time.time() - began


def score_shown(page):
    """The game's own count of apples: the number beside the apple in the bar above the board."""
    return page.evaluate("""() => {
        const numbers = [...document.querySelectorAll('div')].filter((div) =>
            !div.children.length && /^\\d+$/.test(div.textContent.trim()) && div.checkVisibility());
        return numbers.length ? Number(numbers[0].textContent) : null;
    }""")


def save_for_study(page, folder, name):
    """Saves the bot's last moves, and the board as it was left, to study how a game was lost."""
    folder.mkdir(parents=True, exist_ok=True)
    (folder / (name + ".json")).write_text(json.dumps(page.evaluate("snakeBot.bot.lastMoves")))
    picture = page.evaluate("snakeBot.bot.canvas.toDataURL()").split(",")[1]
    (folder / (name + ".png")).write_bytes(base64.b64decode(picture))


def main():
    parser = argparse.ArgumentParser(description="Plays the real game with the browser bot.")
    parser.add_argument("--games", type=int, default=1)
    parser.add_argument("--show", action="store_true", help="play in a window you can watch")
    for name in ("count", "speed", "size"):
        parser.add_argument("--" + name, type=int, help="which picture to press in Settings, counted from 0")
    parser.add_argument("--keep", type=Path, help="a folder to save the end of each game in")
    options = parser.parse_args()
    choices = {name: getattr(options, name) for name in ("count", "speed", "size") if getattr(options, name) is not None}

    game = Game(show=options.show)
    try:
        play(game, choices, options)
    finally:
        game.close()


def play(game, choices, options):
    page = game.page
    page.on("pageerror", lambda error: print("page error:", error))
    game.open()
    if choices:
        choose_settings(page, choices)
    page.evaluate((BROWSER / "dist" / "snake-bot.js").read_text())
    scores = []
    for number in range(1, options.games + 1):
        start_the_bot(page)
        seconds = wait_until_over(page)
        shown = score_shown(page)
        scores.append(shown)
        print("game %d: %s apples by the game's own score | panel: %s | %d seconds"
              % (number, shown, page.locator("#snake-bot-panel").inner_text().replace("\n", " "), seconds), flush=True)
        if options.keep:
            save_for_study(page, options.keep, "game%02d" % number)
        game.wait_after_game()
    print("best", max(scores), "average", round(sum(scores) / len(scores), 1))


if __name__ == "__main__":
    main()
