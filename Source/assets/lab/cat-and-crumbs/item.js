// Cat and Crumbs as it appears in the Lab: the controls, the board and the two
// paths drawn on it. The rules are in puzzle.js, the search is in solver.js and
// the drawing is in drawing.js. The Lab's page calls mount() to put it on show.
import {
  CAT,
  CRUMB,
  EMPTY,
  MAX_SIZE,
  MIN_SIZE,
  capacity,
  checkPath,
  countOf,
  createPuzzle,
  evaluatePath,
  inBounds,
  indexOf,
  randomize,
  resize,
  samePoint,
  setCount,
} from './puzzle.js';
import { Board } from './board.js';
import { FewestLivesSolver } from './solver.js';
import { drawBoard, squareUnder } from './drawing.js';

const START = { cols: 8, rows: 5, cats: 14, crumbs: 7 };
const MIN_SQUARE = 18; // how small and how large a square may be drawn, in pixels
const MAX_SQUARE = 150;
const FIT_SQUARE = 92; // the largest square "Fit" chooses
const ZOOM_STEP = 1.2;
const WALK_TIME = 4000; // milliseconds the solver's mouse takes for a long path
const SLOWEST_STEP = 180; // and the most and least it waits between two squares
const FASTEST_STEP = 40;
const NEXT_KIND = { [EMPTY]: CAT, [CAT]: CRUMB, [CRUMB]: EMPTY };
const ARROW_KEYS = {
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
};

const MARKUP = `
<div class="cc">
  <div class="cc-controls">
    <fieldset class="cc-group">
      <legend class="mono">Grid</legend>
      <label>Width
        <span class="cc-stepper">
          <button type="button" data-step="-1" data-for="cols" aria-label="Narrower">−</button>
          <input type="number" inputmode="numeric" data-part="cols">
          <button type="button" data-step="1" data-for="cols" aria-label="Wider">+</button>
        </span>
      </label>
      <label>Height
        <span class="cc-stepper">
          <button type="button" data-step="-1" data-for="rows" aria-label="Shorter">−</button>
          <input type="number" inputmode="numeric" data-part="rows">
          <button type="button" data-step="1" data-for="rows" aria-label="Taller">+</button>
        </span>
      </label>
    </fieldset>
    <fieldset class="cc-group">
      <legend class="mono">Pieces</legend>
      <label><span>🐱 Cats <output data-part="cats-count"></output></span>
        <input type="range" min="0" data-part="cats">
      </label>
      <label><span>🍪 Crumbs <output data-part="crumbs-count"></output></span>
        <input type="range" min="0" data-part="crumbs">
      </label>
      <label class="cc-check"><input type="checkbox" data-part="move-tokens"> Move the mouse and cheese too</label>
    </fieldset>
    <fieldset class="cc-group">
      <legend class="mono">Zoom</legend>
      <span class="cc-stepper">
        <button type="button" data-part="zoom-out" aria-label="Zoom out">−</button>
        <output data-part="zoom"></output>
        <button type="button" data-part="zoom-in" aria-label="Zoom in">+</button>
      </span>
      <button class="chip" type="button" data-part="zoom-fit">Fit</button>
    </fieldset>
  </div>
  <div class="row">
    <button class="btn small" type="button" data-part="solve">Find a path</button>
    <button class="btn small ghost" type="button" data-part="shuffle">Shuffle the board</button>
    <button class="btn small ghost" type="button" data-part="clear">Clear the paths</button>
  </div>
  <div class="cc-board-frame panel pop">
    <svg class="cc-board" tabindex="0" role="group" aria-label="The puzzle board. Arrow keys walk your own path." data-part="board"></svg>
  </div>
  <p class="cc-hint muted"><strong>Drag</strong> the mouse or the cheese to move them. <strong>Click</strong> a square to switch it between empty, cat and crumb. Click the board and use the <strong>arrow keys</strong> to walk a path of your own; <strong>Backspace</strong> steps back.</p>
  <div class="cc-results">
    <div class="cc-result panel"><h2 class="mono"><i class="cc-dot solver"></i>The solver's path</h2><p data-part="result-solver"></p></div>
    <div class="cc-result panel"><h2 class="mono"><i class="cc-dot yours"></i>Your path</h2><p data-part="result-yours"></p></div>
  </div>
  <p class="cc-verdict" role="status" aria-live="polite" data-part="verdict"></p>
</div>`;

const lives = (count) => count + (count === 1 ? ' life' : ' lives');
const moves = (count) => count + (count === 1 ? ' move' : ' moves');

/*
 * Puts the puzzle into `holder`. Returns a function that takes it away again.
 *
 * This function is long on purpose: everything inside shares the one puzzle on
 * screen, and each piece is a small named function of its own.
 */
export function mount(holder) {
  holder.innerHTML = MARKUP;
  const part = (name) => holder.querySelector('[data-part="' + name + '"]');
  const board = part('board');

  let puzzle = createPuzzle(START.cols, START.rows);
  let squarePx = FIT_SQUARE;
  let paths = { solver: null, yours: null };
  let shown = { solver: 0, yours: 0 }; // how many squares of each path are drawn
  let isWalking = false; // the solver's mouse is on its way
  let walkNumber = 0; // counts walks, so a walk that was cut short stops
  let hover = null; // the square under the pointer
  let drag = null; // { token, over } while the mouse or the cheese is being moved
  let pressed = null; // the square a click began on
  let message = ''; // what went wrong with the solver's answer, if anything

  function draw() {
    board.style.width = puzzle.cols * squarePx + 'px';
    board.style.height = puzzle.rows * squarePx + 'px';
    drawBoard(board, { puzzle, paths, shown, isWalking, hover, drag });
  }

  function describePath(kind) {
    const path = paths[kind];
    const text = part('result-' + kind);
    text.classList.toggle('muted', !path);
    if (!path) {
      text.textContent =
        kind === 'yours' ? 'Not walked yet.' : 'Not found yet. Press "Find a path".';
      return;
    }
    const score = evaluatePath(puzzle, path);
    const step = shown[kind] - 1;
    if (kind === 'solver' && isWalking) {
      text.textContent =
        'Starts with ' +
        lives(score.lives) +
        ' · move ' +
        step +
        ' of ' +
        score.moves +
        ' · ' +
        score.livesAfter[step] +
        ' left';
      return;
    }
    const arrived = samePoint(path[path.length - 1], puzzle.cheese);
    text.textContent = lives(score.lives) + ' · ' + moves(score.moves) + (arrived ? '' : ' so far');
  }

  /* How your finished path compares with the solver's. */
  function verdict() {
    if (message) return message;
    const yours = paths.yours;
    if (isWalking || !yours || !samePoint(yours[yours.length - 1], puzzle.cheese)) return '';
    if (!paths.solver)
      return 'You reached the cheese. Press "Find a path" to see how the solver does.';
    const difference = evaluatePath(puzzle, yours).lives - evaluatePath(puzzle, paths.solver).lives;
    if (difference < 0)
      return 'You beat the solver by ' + lives(-difference) + '. It is quick, not perfect.';
    if (difference === 0) return 'You matched the solver.';
    return (
      'The solver needs ' +
      difference +
      ' fewer ' +
      (difference === 1 ? 'life' : 'lives') +
      ' than you.'
    );
  }

  function refresh() {
    part('cols').value = puzzle.cols;
    part('rows').value = puzzle.rows;
    const cats = countOf(puzzle, CAT);
    const crumbs = countOf(puzzle, CRUMB);
    part('cats').max = capacity(puzzle) - crumbs;
    part('cats').value = cats;
    part('cats-count').textContent = cats;
    part('crumbs').max = capacity(puzzle) - cats;
    part('crumbs').value = crumbs;
    part('crumbs-count').textContent = crumbs;
    part('zoom').textContent = Math.round((squarePx / FIT_SQUARE) * 100) + '%';
    draw();
    describePath('solver');
    describePath('yours');
    part('verdict').textContent = verdict();
    part('verdict').classList.toggle('problem', Boolean(message));
  }

  function clearPaths() {
    walkNumber++;
    isWalking = false;
    paths = { solver: null, yours: null };
    shown = { solver: 0, yours: 0 };
    message = '';
  }

  /* Every change to the puzzle goes through here: the old paths no longer apply. */
  function puzzleChanged() {
    clearPaths();
    refresh();
  }

  function setZoom(px) {
    squarePx = Math.max(MIN_SQUARE, Math.min(MAX_SQUARE, px));
    refresh();
  }

  /* The largest squares that show the whole board without scrolling sideways. */
  function fitZoom() {
    const frame = board.parentElement;
    const style = getComputedStyle(frame);
    const room = frame.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
    setZoom(Math.min(room / puzzle.cols, FIT_SQUARE));
  }

  function setSize(cols, rows) {
    const within = (value, fallback) =>
      Number.isFinite(value) ? Math.max(MIN_SIZE, Math.min(MAX_SIZE, Math.round(value))) : fallback;
    cols = within(cols, puzzle.cols);
    rows = within(rows, puzzle.rows);
    if (cols !== puzzle.cols || rows !== puzzle.rows) {
      puzzle = resize(puzzle, cols, rows);
      clearPaths();
      fitZoom();
    } else refresh();
  }

  /* Walks the solver's mouse along its path, a square at a time. */
  function walk(path) {
    const thisWalk = ++walkNumber;
    paths.solver = path;
    shown.solver = 1;
    isWalking = true;
    const wait = Math.max(FASTEST_STEP, Math.min(SLOWEST_STEP, WALK_TIME / path.length));
    const step = () => {
      if (thisWalk !== walkNumber) return;
      if (shown.solver >= path.length) isWalking = false;
      else shown.solver++;
      refresh();
      if (isWalking) setTimeout(step, wait);
    };
    step();
  }

  function solve() {
    walkNumber++;
    isWalking = false;
    message = '';
    const answer = new FewestLivesSolver(new Board(puzzle)).solve();
    // The page scores the path itself, so a solver that reports the wrong lives is caught.
    const problem = checkPath(puzzle, answer.path);
    const needed = problem ? null : evaluatePath(puzzle, answer.path).lives;
    if (problem || needed !== answer.lives) {
      paths.solver = null;
      message = problem
        ? 'The solver returned a path that is not allowed. ' + problem
        : 'The solver says ' + lives(answer.lives) + ', but its path needs ' + needed + '.';
      refresh();
      return;
    }
    walk(answer.path);
  }

  /* One step of your own path. Stepping onto the square you just left takes the step back. */
  function walkYourself(step) {
    const path = paths.yours ?? [{ ...puzzle.mouse }];
    const last = path[path.length - 1];
    const next = { x: last.x + step.x, y: last.y + step.y };
    if (path.length > 1 && samePoint(next, path[path.length - 2])) return stepBack();
    const blocked =
      samePoint(last, puzzle.cheese) ||
      !inBounds(puzzle, next.x, next.y) ||
      path.some((square) => samePoint(square, next));
    if (blocked) return;
    path.push(next);
    paths.yours = path;
    shown.yours = path.length;
    refresh();
  }

  function stepBack() {
    if (!paths.yours) return;
    paths.yours.pop();
    if (paths.yours.length < 2) paths.yours = null;
    shown.yours = paths.yours ? paths.yours.length : 0;
    refresh();
  }

  const tokenOn = (square) =>
    samePoint(square, puzzle.mouse) ? 'mouse' : samePoint(square, puzzle.cheese) ? 'cheese' : null;

  board.addEventListener('pointerdown', (event) => {
    const square = squareUnder(board, puzzle, event);
    if (!square || event.button !== 0) return;
    const token = tokenOn(square);
    if (token) {
      drag = { token, over: square };
      board.setPointerCapture(event.pointerId);
      draw();
    } else pressed = square;
  });

  board.addEventListener('pointermove', (event) => {
    const square = squareUnder(board, puzzle, event);
    if (drag) {
      // A token cannot land on the other one, so it stays over the last free square.
      const other = drag.token === 'mouse' ? puzzle.cheese : puzzle.mouse;
      if (square && !samePoint(square, other) && !samePoint(square, drag.over)) {
        drag.over = square;
        draw();
      }
      return;
    }
    board.classList.toggle('over-token', Boolean(square && tokenOn(square)));
    if ((square && hover && samePoint(square, hover)) || (!square && !hover)) return;
    hover = square;
    draw();
  });

  board.addEventListener('pointerup', (event) => {
    const square = squareUnder(board, puzzle, event);
    if (drag) {
      const { token, over } = drag;
      drag = null;
      if (samePoint(over, puzzle[token])) return draw();
      puzzle[token] = over;
      puzzle.cells[indexOf(puzzle, over.x, over.y)] = EMPTY;
      return puzzleChanged();
    }
    if (pressed && square && samePoint(pressed, square)) {
      const index = indexOf(puzzle, square.x, square.y);
      puzzle.cells[index] = NEXT_KIND[puzzle.cells[index]];
      puzzleChanged();
    }
    pressed = null;
  });

  board.addEventListener('pointercancel', () => {
    drag = null;
    pressed = null;
    draw();
  });

  board.addEventListener('pointerleave', () => {
    if (drag || !hover) return;
    hover = null;
    draw();
  });

  // The arrow keys walk only while the board has the keyboard, so they still scroll the page elsewhere.
  board.addEventListener('keydown', (event) => {
    const step = ARROW_KEYS[event.key];
    if ((!step && event.key !== 'Backspace') || event.ctrlKey || event.metaKey || event.altKey)
      return;
    event.preventDefault();
    if (isWalking) return;
    if (step) walkYourself(step);
    else stepBack();
  });

  for (const name of ['cols', 'rows']) {
    part(name).min = MIN_SIZE;
    part(name).max = MAX_SIZE;
    part(name).addEventListener('change', () =>
      setSize(Number(part('cols').value), Number(part('rows').value))
    );
  }
  for (const button of holder.querySelectorAll('[data-step]')) {
    button.addEventListener('click', () => {
      const step = Number(button.dataset.step);
      const isCols = button.dataset.for === 'cols';
      setSize(puzzle.cols + (isCols ? step : 0), puzzle.rows + (isCols ? 0 : step));
    });
  }
  for (const [name, kind] of [
    ['cats', CAT],
    ['crumbs', CRUMB],
  ]) {
    part(name).addEventListener('input', () => {
      setCount(puzzle, kind, Number(part(name).value));
      puzzleChanged();
    });
  }
  part('shuffle').addEventListener('click', () => {
    randomize(puzzle, {
      cats: countOf(puzzle, CAT),
      crumbs: countOf(puzzle, CRUMB),
      moveTokens: part('move-tokens').checked,
    });
    puzzleChanged();
  });
  part('solve').addEventListener('click', solve);
  part('clear').addEventListener('click', () => {
    clearPaths();
    refresh();
  });
  part('zoom-in').addEventListener('click', () => setZoom(squarePx * ZOOM_STEP));
  part('zoom-out').addEventListener('click', () => setZoom(squarePx / ZOOM_STEP));
  part('zoom-fit').addEventListener('click', fitZoom);

  randomize(puzzle, { cats: START.cats, crumbs: START.crumbs });
  fitZoom();

  return () => {
    walkNumber++; // stops a walk that is under way
    holder.replaceChildren();
  };
}
