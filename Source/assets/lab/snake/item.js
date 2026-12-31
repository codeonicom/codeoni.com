// Snake as it appears in the Lab: the controls, the board, and a bot or the
// visitor at the wheel. The bot's thinking is in planner.js, the rules are in
// game.js, the drawing is in drawing.js and the sentences are in words.js. The
// Lab's page calls mount() to put it on show.
import { DOWN, LEFT, Planner, RIGHT, UP, stepFrom } from './planner.js';
import { MAX_SIZE, MIN_SIZE, SnakeGame } from './game.js';
import { bestOn, noteScore } from './best-scores.js';
import { drawBoard } from './drawing.js';
import { endingFor, reasonFor } from './words.js';

const START = { cols: 17, rows: 15 };
const SPEEDS = [1, 2, 4, 7, 12, 20, 40, 80, 160]; // moves a second, one for each stop of the slider
const LARGEST_SQUARE = 40; // pixels
const TALLEST_BOARD = 75; // the most of the window's height the board takes, in percent
const LONGEST_FRAME = 250; // milliseconds: after a longer pause, such as a hidden tab, play carries on from there
const LONGEST_THINK = 12; // milliseconds spent on moves before the board is drawn again
const MOST_TURNS_WAITING = 2; // turns pressed ahead of the snake that are remembered
const SWIPE = 24; // pixels a finger moves before it counts as a turn
const ARROW_KEYS = { ArrowUp: UP, ArrowDown: DOWN, ArrowLeft: LEFT, ArrowRight: RIGHT };

const MARKUP = `
<div class="sn">
  <div class="lab-controls">
    <fieldset class="lab-group">
      <legend class="mono">At the wheel</legend>
      <span class="lab-choice">
        <label><input type="radio" name="sn-driver" value="bot" checked><span>The bot</span></label>
        <label><input type="radio" name="sn-driver" value="you"><span>You drive</span></label>
      </span>
      <label class="lab-check" data-part="thinking-control"><input type="checkbox" data-part="thinking" checked> Show its thinking</label>
    </fieldset>
    <fieldset class="lab-group">
      <legend class="mono">Board</legend>
      <label>Width
        <span class="lab-stepper">
          <button type="button" data-step="-1" data-for="cols" aria-label="Narrower">−</button>
          <input type="number" inputmode="numeric" data-part="cols">
          <button type="button" data-step="1" data-for="cols" aria-label="Wider">+</button>
        </span>
      </label>
      <label>Height
        <span class="lab-stepper">
          <button type="button" data-step="-1" data-for="rows" aria-label="Shorter">−</button>
          <input type="number" inputmode="numeric" data-part="rows">
          <button type="button" data-step="1" data-for="rows" aria-label="Taller">+</button>
        </span>
      </label>
    </fieldset>
    <fieldset class="lab-group">
      <legend class="mono">Speed</legend>
      <label><span data-part="speed-text"></span>
        <input type="range" min="0" max="${SPEEDS.length - 1}" data-part="speed">
      </label>
    </fieldset>
  </div>
  <div class="row">
    <button class="btn small" type="button" data-part="play">Play</button>
    <button class="btn small ghost" type="button" data-part="step">Step one move</button>
    <button class="btn small ghost" type="button" data-part="new">New game</button>
  </div>
  <div class="sn-board-frame panel pop">
    <svg class="sn-board" data-part="board"></svg>
  </div>
  <p class="sn-reason" data-part="reason"></p>
  <dl class="sn-numbers panel">
    <div><dt class="mono">Apples</dt><dd data-part="apples"></dd></div>
    <div><dt class="mono">Moves</dt><dd data-part="moves"></dd></div>
    <div><dt class="mono">Length</dt><dd data-part="length"></dd></div>
    <div><dt class="mono">Board full</dt><dd data-part="full"></dd></div>
    <div><dt class="mono">Bot's best</dt><dd data-part="best-bot"></dd></div>
    <div><dt class="mono">Your best</dt><dd data-part="best-you"></dd></div>
  </dl>
  <p class="sn-ending" role="status" aria-live="polite" data-part="ending"></p>
</div>`;

const HINTS = {
  bot: 'Press Play to watch, or Step to go through it a move at a time.',
  you: 'Click the board and steer with the arrow keys, or swipe on it. Space pauses.',
};
const BOARD_LABELS = {
  bot: 'The Snake board, played by the bot.',
  you: 'The Snake board. Arrow keys steer the snake, and Space pauses.',
};

const wantsLessMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/*
 * Puts the game into `holder`. Returns a function that takes it away again.
 *
 * This function is long on purpose: everything inside shares the one game on
 * screen, and each piece is a small named function of its own.
 */
export function mount(holder) {
  holder.innerHTML = MARKUP;
  const part = (name) => holder.querySelector('[data-part="' + name + '"]');
  const board = part('board');

  let size = { ...START };
  let driver = 'bot'; // or 'you'
  let game = null;
  let planner = null;
  let plan = null; // the way to the apple the bot found for its last move, for the drawing
  let reason = ''; // why the bot made its last move
  let turns = []; // the visitor's turns the snake has not made yet
  let lastMove = null; // { leaving, ate }: what the drawing needs to slide the snake
  let isPlaying = false;
  let frame = 0; // the number of the animation frame asked for
  let lastFrameAt = null;
  let owed = 0; // how much of the next move is due: at 1 it is made
  const speedOf = { bot: 4, you: 3 }; // each driver's place in SPEEDS
  let swipeFrom = null; // where a finger was when its last turn was counted

  function draw() {
    const isSliding = isPlaying && lastMove && !wantsLessMotion();
    drawBoard(board, {
      game,
      slide: isSliding ? { ...lastMove, progress: Math.min(owed, 1) } : null,
      plan: part('thinking').checked ? plan : null,
    });
  }

  function writeNumbers() {
    const squares = game.cols * game.rows;
    const best = bestOn(game.cols, game.rows);
    const numbers = {
      apples: game.eaten,
      moves: game.moves,
      length: game.snake.length,
      full: Math.floor((game.snake.length / squares) * 100) + '%',
      'best-bot': best.bot || '-',
      'best-you': best.you || '-',
    };
    for (const [name, value] of Object.entries(numbers)) part(name).textContent = value;
    const isShowingReason = driver === 'bot' && part('thinking').checked && reason;
    part('reason').textContent = isShowingReason ? reason : HINTS[driver];
  }

  /* Everything that changes when play starts, stops or passes to another driver. */
  function writeControls() {
    part('cols').value = size.cols;
    part('rows').value = size.rows;
    part('play').textContent = isPlaying ? 'Pause' : game.ending ? 'Play again' : 'Play';
    part('step').hidden = driver === 'you';
    part('step').disabled = Boolean(game.ending);
    part('thinking-control').hidden = driver === 'you';
    const speedText =
      SPEEDS[speedOf[driver]] + (speedOf[driver] ? ' moves' : ' move') + ' a second';
    part('speed').value = speedOf[driver];
    part('speed').setAttribute('aria-valuetext', speedText);
    part('speed-text').textContent = speedText;
    // The board is a stop for the Tab key only while the keyboard steers it.
    board.classList.toggle('driven', driver === 'you');
    board.setAttribute('role', driver === 'you' ? 'group' : 'img');
    board.setAttribute('aria-label', BOARD_LABELS[driver]);
    if (driver === 'you') board.setAttribute('tabindex', '0');
    else board.removeAttribute('tabindex');
  }

  function refresh() {
    draw();
    writeNumbers();
    writeControls();
  }

  /* The largest squares that fit the frame, and leave the whole board in view. */
  function fitBoard() {
    const { cols, rows } = size;
    const tallest = (TALLEST_BOARD * cols) / rows;
    board.style.width = `min(100%, ${cols * LARGEST_SQUARE}px, ${tallest}vh)`;
  }

  function newGame() {
    pause();
    game = new SnakeGame(size.cols, size.rows);
    planner = new Planner(size.cols, size.rows);
    plan = null;
    reason = '';
    turns = [];
    lastMove = null;
    part('ending').textContent = '';
    fitBoard();
    refresh();
  }

  /* The planner's move, with what it was thinking kept for the page. */
  function askTheBot() {
    const thought = planner.think(game.snake, game.apple);
    plan = null;
    if (thought.way) {
      const squares = [game.snake[0]];
      for (const direction of thought.way)
        squares.push(stepFrom(squares[squares.length - 1], direction));
      plan = { squares, isTaken: thought.choice === 'eat' };
    }
    return thought;
  }

  function moveOnce() {
    const before = game.snake;
    const eatenBefore = game.eaten;
    const thought = driver === 'bot' ? askTheBot() : null;
    game.move(thought ? thought.move : turns.shift() || game.heading);
    const ate = game.eaten > eatenBefore;
    if (thought) {
      reason = reasonFor(thought, ate);
      game.stopIfCircling();
    }
    const hasMoved = game.snake !== before;
    lastMove = hasMoved ? { leaving: ate ? null : before[before.length - 1], ate } : null;
    if (game.ending) finish();
  }

  function finish() {
    isPlaying = false;
    const botBest = bestOn(game.cols, game.rows).bot;
    part('ending').textContent = endingFor(game, driver, botBest);
    noteScore(game.cols, game.rows, driver, game.eaten);
  }

  /* One picture on screen: makes the moves that are due, then draws the snake part of the way through the last. */
  function showFrame(now) {
    if (!isPlaying || !board.isConnected) return; // paused, or the page was left
    const passed = Math.min(now - (lastFrameAt ?? now), LONGEST_FRAME);
    lastFrameAt = now;
    owed += (passed / 1000) * SPEEDS[speedOf[driver]];
    const thinkingSince = performance.now();
    let hasMoved = false;
    while (owed >= 1 && isPlaying) {
      moveOnce();
      owed--;
      hasMoved = true;
      if (performance.now() - thinkingSince > LONGEST_THINK) owed = Math.min(owed, 0.99);
    }
    if (!isPlaying) return refresh(); // the game has ended
    // Without sliding there is nothing new to draw between two moves.
    if (hasMoved || !wantsLessMotion()) draw();
    if (hasMoved) writeNumbers();
    frame = requestAnimationFrame(showFrame);
  }

  function play() {
    if (isPlaying) return;
    if (game.ending) newGame();
    isPlaying = true;
    lastFrameAt = null;
    owed = 1; // the first move is made at once
    writeControls();
    frame = requestAnimationFrame(showFrame);
  }

  /* Stops the clock. A game left half way still counts towards the best score. */
  function pause() {
    isPlaying = false;
    cancelAnimationFrame(frame);
    if (game) noteScore(game.cols, game.rows, driver, game.eaten);
  }

  function pressPlay() {
    if (isPlaying) {
      pause();
      refresh();
      return;
    }
    if (driver === 'you') board.focus({ preventScroll: true });
    play();
  }

  /* The visitor's turn. Turning straight back is ignored, since it would end the game at once. */
  function steer(direction) {
    if (game.ending) return; // a key still being pressed must not start the next game
    const facing = turns[turns.length - 1] || game.heading;
    const isTurn = facing.x !== direction.x && facing.y !== direction.y;
    if (isTurn && turns.length < MOST_TURNS_WAITING) turns.push(direction);
    play();
  }

  function setDriver(chosen) {
    pause(); // the score so far belongs to the driver who made it
    game = null;
    driver = chosen;
    newGame();
  }

  function setSize(cols, rows) {
    const within = (value, fallback) =>
      Number.isFinite(value) && value > 0
        ? Math.max(MIN_SIZE, Math.min(MAX_SIZE, Math.round(value)))
        : fallback;
    const wanted = { cols: within(cols, size.cols), rows: within(rows, size.rows) };
    const isSame = wanted.cols === size.cols && wanted.rows === size.rows;
    size = wanted;
    if (isSame) writeControls();
    else newGame();
  }

  // The keys steer only while the board has the keyboard, so they still scroll the page elsewhere.
  board.addEventListener('keydown', (event) => {
    if (driver !== 'you' || event.ctrlKey || event.metaKey || event.altKey) return;
    const direction = ARROW_KEYS[event.key];
    if (!direction && event.key !== ' ') return;
    event.preventDefault();
    if (event.repeat) return;
    if (direction) steer(direction);
    else pressPlay();
  });

  // Without the keyboard the snake cannot be steered, so the game waits.
  board.addEventListener('blur', () => {
    if (driver !== 'you' || !isPlaying) return;
    pause();
    refresh();
  });

  // Pressing Pause would take the keyboard from the board first, pause the game and then start it again.
  part('play').addEventListener('mousedown', (event) => {
    if (driver === 'you') event.preventDefault();
  });

  board.addEventListener('pointerdown', (event) => {
    if (driver !== 'you' || event.button !== 0) return;
    board.focus({ preventScroll: true });
    board.setPointerCapture(event.pointerId);
    swipeFrom = { x: event.clientX, y: event.clientY };
  });
  board.addEventListener('pointermove', (event) => {
    if (!swipeFrom) return;
    const x = event.clientX - swipeFrom.x;
    const y = event.clientY - swipeFrom.y;
    if (Math.max(Math.abs(x), Math.abs(y)) < SWIPE) return;
    if (Math.abs(x) > Math.abs(y)) steer(x > 0 ? RIGHT : LEFT);
    else steer(y > 0 ? DOWN : UP);
    swipeFrom = { x: event.clientX, y: event.clientY };
  });
  for (const name of ['pointerup', 'pointercancel']) {
    board.addEventListener(name, () => {
      swipeFrom = null;
    });
  }

  for (const name of ['cols', 'rows']) {
    part(name).min = MIN_SIZE;
    part(name).max = MAX_SIZE;
    part(name).addEventListener('change', () =>
      setSize(Number(part('cols').value), Number(part('rows').value))
    );
  }
  for (const button of holder.querySelectorAll('[data-step]')) {
    button.addEventListener('click', () => {
      const change = Number(button.dataset.step);
      const isCols = button.dataset.for === 'cols';
      setSize(size.cols + (isCols ? change : 0), size.rows + (isCols ? 0 : change));
    });
  }
  for (const choice of holder.querySelectorAll('[name="sn-driver"]')) {
    choice.addEventListener('change', () => setDriver(choice.value));
  }
  part('speed').addEventListener('input', () => {
    speedOf[driver] = Number(part('speed').value);
    writeControls();
  });
  part('thinking').addEventListener('change', refresh);
  part('play').addEventListener('click', pressPlay);
  part('step').addEventListener('click', () => {
    pause();
    moveOnce();
    refresh();
  });
  part('new').addEventListener('click', newGame);

  newGame();

  return () => {
    pause();
    holder.replaceChildren();
  };
}
