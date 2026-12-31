# CodeOni Snake Bot

Plays the Snake game on Google's search page by looking at it. It never reads the game's own code or data: it works from the picture, and it presses the arrow keys.

There are two of it, with the same idea inside:

| | The JavaScript bot | The Python bot |
|---|---|---|
| Folder | [`browser/`](browser/) | `snakebot/` |
| Runs | in the game's own page | beside the browser, on macOS only |
| Sees | the canvas the game is drawn on | the screen |
| Presses | arrow keys made by a script, which the browser marks as synthetic | real keys |
| To set up | nothing | Python, and two macOS permissions |
| Best game so far | 251 apples (a full board) | 155 apples |

It is a programming exercise. How it was built is told in five posts on codeoni.com, starting with [A bot that plays Snake by watching](https://codeoni.com/blog/a-bot-that-plays-snake-by-watching).

## Run the JavaScript bot

Take the bookmark or the script from [How to use CodeOni Snake Bot](https://codeoni.com/blog/how-to-use-codeoni-snake-bot), or from `browser/dist/` here. Open the [game](https://www.google.com/fbx?fbx=snake_arcade), choose the settings, press the bookmark (or paste the script into the console), and press Start in the panel. Escape stops it. The details are in [`browser/README.md`](browser/README.md).

## Run the Python bot

You need macOS and Python 3.9 or newer. It uses Quartz, a part of macOS, to press the keys and to tell which window is in front. Once, from this folder:

```
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

macOS has to allow two things for the app your terminal runs in, under System Settings, Privacy & Security: **Screen Recording**, to see the game, and **Accessibility**, to press the keys. Quit that app and open it again afterwards.

Then, each time:

```
source .venv/bin/activate
python -m snakebot
```

1. Open the Snake game in any browser, on the main screen, and press Play.
2. Click the game, so its window is in front. The bot starts by itself.
3. **Escape stops it.** The keys go to whichever window is in front, so stop it before doing anything else.

Keep the game's window uncovered: anything drawn over it blinds the bot. Only one copy can run at a time, and it refuses to start a second. The end of each game is saved in `lost-games`: the last pictures, marked with what the bot believed, and a list of its moves.

### Other ways to run it

```
python -m snakebot.bot --screen --watch     says what it sees on the screen, and presses nothing
python -m snakebot.bot --games 5 --show     plays in a test browser of its own, in a window
python -m snakebot.bot --games 5            the same, hidden
```

The last two need `playwright install chromium` once. `--log` prints every move, `--keep folder` saves the end of each game, and `--help` lists the rest.

## How it works

**The eyes** go by colour. The board is green, the snake blue, an apple red, and the head is where the white of the eyes is. The two greens of the board take turns from square to square, so the usual length of one green is the size of a square. That is how the bot knows the size of the board without being told.

**The clock** is the hard part. The game moves the snake one square about every 135 to 140 milliseconds, and then draws the head sliding there, so the picture is one square behind the game. A key counts for a square only if it arrives before the head reaches that square's middle. So the bot keeps its own copy of the snake, one move ahead, and uses the picture to see the moment each move happens. The snake blinks, and then the bot counts by the clock.

**The brain** takes the shortest way to the apple, but only if the snake could still reach its own tail after eating. A snake that can reach its tail can follow it for ever. If the way is not safe, it keeps the tail in reach and waits for the board to open up.

| File | What it does |
|---|---|
| `snakebot/vision.py` | The eyes |
| `snakebot/planner.py` | The brain |
| `snakebot/bot.py` | The clock and the loop: keeps the copy of the snake, and presses each key in time |
| `snakebot/screen.py` | The game in your own browser: pictures of the screen, real keys, Escape, and the lock that keeps a second copy out |
| `snakebot/game.py` | The game in a test browser of its own |
| `snakebot/practice.py` | A plain Snake game in memory, for trying the brain |
| `tests/` | The brain on small boards and whole practice games, and the eyes on pictures of the real game |
| `browser/` | The JavaScript bot, with a README of its own |

## What it can play

- The usual colours, in a window of any size. The board has been read correctly at 0.6 to 2.5 times the usual size.
- The three sizes of board, any speed (it is measured, not assumed) and several apples at once.

It cannot play other themes, fruit or graphics, or the game's other modes.

## Known limits

- Whole real games have only been played on the usual board (17 by 15), with one apple, at the usual speed. The other sizes are read correctly from pictures. The other settings are built in and not proven.
- The best scores are single games, not averages. In practice games in memory the Python brain averages about 228 apples of 251, and the JavaScript one eats 243 to 251.
- The Python bot's 155 was in its own test window. In the author's own browser, with real keys, its best was 73, before the latest fixes to its timing.
- A new apple grows from small. One that appears right in front of the head can be eaten before it is seen. The bot puts its copy of the snake right from the length of the drawn one.

## Test it

```
python -m pytest
cd browser && node --test
```

`npm run check` in the folder above checks the style of the JavaScript, and that the script codeoni.com serves is the one built from `browser/src`.

## Make it your own

You may copy this bot, change it and build your own on it, as long as it is not for money. Credit Pasan Ratnayake with a link to https://codeoni.com or this repository, say that you changed it, and give your version its own name. For commercial use, write to pasan@dev.codeoni.com first. Improvements are welcome as pull requests. The exact terms are in [LICENSE](../LICENSE). They cover this folder and the Lab; the rest of the site is not for copying.
