# CodeOni Snake Bot

Plays Google's Snake game for you, from inside the page. There is nothing to install: open the game, add the bot, press Start.

It is a programming exercise. It looks at the picture of the board, as a person would, and presses the arrow keys. It does not read or change the game's own code.

## Use it

First open the game: <https://www.google.com/fbx?fbx=snake_arcade>. Choose the settings you want and make the window any size you like. Then add the bot in one of two ways. Visitors to codeoni.com get the same bookmark and script from [How to use CodeOni Snake Bot](https://codeoni.com/blog/how-to-use-codeoni-snake-bot).

**With a bookmark** (easiest after the first time)

1. Open `dist/install.html` in your browser and drag the green button to your bookmarks bar.
2. On the game's page, press the bookmark.

**With the console**

1. On the game's page, open the console: Option + Command + J in Chrome on a Mac, Ctrl + Shift + J on Windows and Linux.
2. Copy everything in `dist/snake-bot.js`, paste it in and press Return. Chrome may first ask you to type `allow pasting`.

A small panel appears in the corner of the page. Press **Start**. The bot presses Play for you if the game is waiting for it.

- **Escape**, or the Stop button, stops the bot. The snake carries on, so be ready with the arrow keys.
- Keep the game's tab in front. Browsers stop drawing pages you cannot see.
- To play again, press Start again. To change settings, change them in the game first.
- If you start the bot yourself after pressing Play, do it before the first arrow key: the bot has to see the snake at rest.

## Which settings work

This is what has and has not been tried on the real game so far.

| Setting | |
|---|---|
| The usual board (17 by 15), one apple, usual speed | Whole games played |
| Small (10 by 9) and large (24 by 21) boards | The bot reads them correctly. No live game played yet |
| 3, 5 or 10 apples at once | Made to work, and 3 tried in practice games. No live game played yet |
| The other two speeds | Made to work, since the bot times the moves itself. Not tried yet |
| Small windows | The bot reads the board correctly. Resizing during a game is not tried yet |
| Other colours, themes, pictures of fruit or graphics | Not supported. The bot looks for a blue snake, a red apple and green grass |
| Other game modes (walls, portals and so on) | Not supported. The bot knows only the plain rules |

If the bot says it cannot see the game, choose Settings in the game and then Reset.

The best game so far is 251 apples, which fills the board. It was started from the bookmark by hand. That is one game, not an average. Pasting into the console has not been tried by hand: tests put the script into the page by program.

Two games were lost because the bot's list of the snake's squares stopped matching the real snake. One, at 71 apples, was because it had eaten two apples it never saw, and `measure` in `src/follower.js` now puts that right. The other, at 187, was before that change, and its cause was not found.

## How it works

The browser tells the bot each time the page is about to be drawn, and the bot does three things.

**It looks.** It copies the dots of the board and sorts them by colour: green is grass, blue is snake, red is apple and white is the snake's eyes. The two greens take turns from square to square, so the length of one turn is the size of a square. That is how the bot knows the size of the board without being told.

**It follows the snake.** The game moves the snake one whole square at a time and then draws the head sliding there, so the picture is one square behind the game. When the eyes pass the middle of a square, the game has just made a move. The bot counts that move on its own list of the snake's squares. The snake's eyes close when it blinks. The game's moves are as regular as a clock, so the bot counts by the clock until they open.

**It thinks, and presses a key.** Straight after each move, it finds the shortest way to an apple, imagines the snake after eating it, and checks that the head could still reach its own tail. A snake that can reach its tail can follow it for ever and is never trapped. If the way is safe, it takes the first step. If not, it keeps close to safety and waits for the board to open up. The key is pressed at once, which leaves most of a move to spare.

| File | What it does |
|---|---|
| `src/vision.js` | The eyes: finds the board and reads it into squares |
| `src/planner.js` | The brain: chooses the next move |
| `src/follower.js` | Says when the game has moved, and keeps the list of the snake's squares |
| `src/bot.js` | The loop that joins those three |
| `src/page.js` | Everything done to the page: find the game, take its picture, press Play and the arrow keys |
| `src/panel.js` | The panel with Start and Stop |
| `src/main.js` | Puts the panel on the page and joins it to the bot |
| `build.js` | Joins the files above into the one file you paste |

## Change it

You need Node 20 or newer. There are no packages to install.

```
node build.js      # after every change in src/, makes the files in dist/ again, and the site's copy
node --test        # checks the brain and the eyes
```

Do not edit the files in `dist/`, or `Source/assets/scripts/snake-bot.js`, the copy codeoni.com serves: the next build replaces them. A test in `tests/snake-bot.test.mjs`, two folders up, fails when any of them is not what `src/` builds.

Keep every import in `src/` on one line. The build takes them out a line at a time.

To play whole games on the real page in a hidden browser, set up the Python side as the README one folder up describes, and then:

```
../.venv/bin/python tests/play_live.py --games 3
../.venv/bin/python tests/play_live.py --size 1 --speed 2 --count 1 --keep some/folder
```

`--size`, `--speed` and `--count` say which picture to press in that row of the game's settings, counted from 0. `--keep` saves the last 60 moves of each game, to study how it was lost.

If Google changes the game's colours, the numbers to change are at the top of `src/vision.js`. If it changes the game's timing, they are at the top of `src/follower.js`.
