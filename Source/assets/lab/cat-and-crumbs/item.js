// Cat and Crumbs as it appears in the Lab: the controls, the board, the search
// played back on it and the two paths drawn on it. The rules are in puzzle.js,
// the search is in solver.js and the drawing is in drawing.js. The Lab's page
// calls mount() to put it on show.
import {
  CAT,
  CRUMB,
  EMPTY,
  MAX_SIZE,
  MIN_SIZE,
  WALL,
  canReachCheese,
  capacity,
  cellAt,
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
  setWalls,
} from './puzzle.js';
import { Board } from './board.js';
import { FewestLivesSolver } from './solver.js';
import { drawBoard, squareUnder } from './drawing.js';

const START = { cols: 8, rows: 5, cats: 14, crumbs: 7 };
const WALL_SHARE = 0.2; // how much of the board is walls when Advanced is chosen
const MIN_SQUARE = 18; // how small and how large a square may be drawn, in pixels
const MAX_SQUARE = 150;
const FIT_SQUARE = 92; // the largest square "Fit" chooses
const ZOOM_STEP = 1.2;
const SEARCH_TIME = 7000; // milliseconds the search takes to play back on a large board
const SLOWEST_WRITE = 260; // the most it waits between two numbers
const SHORTEST_TICK = 30; // on a large board, several numbers are written in each tick
const PAUSE_ON_ANSWER = 1400; // how long the finished search stays up before the mouse walks
const WALK_TIME = 4000; // milliseconds the solver's mouse takes for a long path
const SLOWEST_STEP = 180; // and the most and least it waits between two squares
const FASTEST_STEP = 40;
// What clicking a square turns it into, in order.
const CLICK_ORDER = {
  basic: [EMPTY, CAT, CRUMB],
  advanced: [EMPTY, CAT, CRUMB, WALL],
};
const SLIDERS = [
  ['cats', CAT],
  ['crumbs', CRUMB],
  ['walls', WALL],
];
const ARROW_KEYS = {
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
};

const MARKUP = `
<div class="cc">
  <div class="lab-controls">
    <fieldset class="lab-group">
      <legend class="mono">Level</legend>
      <span class="lab-choice">
        <label><input type="radio" name="cc-level" value="basic" checked><span>Basic</span></label>
        <label><input type="radio" name="cc-level" value="advanced"><span>Advanced</span></label>
      </span>
    </fieldset>
    <fieldset class="lab-group">
      <legend class="mono">Grid</legend>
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
      <legend class="mono">Zoom</legend>
      <span class="lab-stepper">
        <button type="button" data-part="zoom-out" aria-label="Zoom out">−</button>
        <output data-part="zoom"></output>
        <button type="button" data-part="zoom-in" aria-label="Zoom in">+</button>
      </span>
      <button class="chip" type="button" data-part="zoom-fit">Fit</button>
    </fieldset>
    <fieldset class="lab-group">
      <legend class="mono">Pieces</legend>
      <label><span>🐱 Cats <output data-part="cats-count"></output></span>
        <input type="range" min="0" data-part="cats">
      </label>
      <label><span>🍪 Crumbs <output data-part="crumbs-count"></output></span>
        <input type="range" min="0" data-part="crumbs">
      </label>
      <label data-part="walls-control" hidden><span>🧱 Walls <output data-part="walls-count"></output></span>
        <input type="range" min="0" data-part="walls">
      </label>
      <label class="lab-check"><input type="checkbox" data-part="move-tokens"> Move the mouse and cheese too</label>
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
  <p class="cc-hint muted"><strong>Drag</strong> the mouse or the cheese to move them. <strong>Click</strong> a square to switch it between <span data-part="hint-kinds"></span>. Click the board and use the <strong>arrow keys</strong> to walk a path of your own; <strong>Backspace</strong> steps back.</p>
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
  let level = 'basic'; // or 'advanced', which has walls
  let squarePx = FIT_SQUARE;
  let paths = { solver: null, yours: null };
  let shown = { solver: 0, yours: 0 }; // how many squares of each path are drawn
  let search = null; // { writes, count, path } while the search is played back: `count` numbers are written
  let isCutOff = false; // the solver has answered that walls leave no way through
  let isWalking = false; // the solver's mouse is on its way
  let walkNumber = 0; // counts walks, so a walk that was cut short stops
  let hover = null; // the square under the pointer
  let drag = null; // { token, over } while the mouse or the cheese is being moved
  let pressed = null; // the square a click began on
  let message = ''; // what went wrong with the solver's answer, if anything

  function draw() {
    board.style.width = puzzle.cols * squarePx + 'px';
    board.style.height = puzzle.rows * squarePx + 'px';
    drawBoard(board, { puzzle, paths, shown, isWalking, hover, drag, search: searchSoFar() });
  }

  /* What the search has written so far, for the drawing. A later number on a square replaces an earlier one. */
  function searchSoFar() {
    if (!search) return null;
    const numbers = new Map();
    for (const write of search.writes.slice(0, search.count)) {
      numbers.set(write.square.x + ',' + write.square.y, write);
    }
    // The ring that reaches the mouse is finished before the search stops, so
    // her number may not be the last one written. Once all are up, hers is the one to point at.
    const isFinished = search.count >= search.writes.length;
    const latest =
      isFinished && search.path
        ? numbers.get(puzzle.mouse.x + ',' + puzzle.mouse.y)
        : search.writes[search.count - 1];
    return { numbers, latest, route: (isFinished && search.path) || [] };
  }

  /* One line on the number the search has just written, and where it came from. */
  function describeSearch() {
    const { square, lives: needed, nextStep } = searchSoFar().latest;
    const isFinished = search.count >= search.writes.length;
    if (!nextStep)
      return (
        'On the cheese she needs 1 life. The search spreads out from there' +
        (countOf(puzzle, WALL) > 0 ? ', but never onto a wall.' : '.')
      );
    if (isFinished && !search.path)
      return 'The search has nowhere left to spread, and it has not reached the mouse.';
    if (samePoint(square, puzzle.mouse))
      return isFinished
        ? 'The search has reached the mouse. She starts with ' + lives(needed) + '.'
        : 'The search has reached the mouse: ' +
            lives(needed) +
            ' so far. The ring is nearly done.';
    const after = searchSoFar().numbers.get(nextStep.x + ',' + nextStep.y).lives;
    const kind = puzzle.cells[indexOf(puzzle, square.x, square.y)];
    if (kind === CAT) return 'A cat takes 3, so ' + after + ' + 3 = ' + needed + ' to arrive here.';
    if (kind === CRUMB && needed === after)
      return 'A crumb gives 1, but she can never arrive with fewer than 1.';
    if (kind === CRUMB)
      return 'A crumb gives 1, so ' + after + ' − 1 = ' + needed + ' to arrive here.';
    return 'An empty square changes nothing: ' + needed + ' to arrive here.';
  }

  function describePath(kind) {
    const path = paths[kind];
    const text = part('result-' + kind);
    const isSearching = kind === 'solver' && Boolean(search);
    const hasNoWay = kind === 'solver' && isCutOff;
    text.classList.toggle('muted', !path && !isSearching && !hasNoWay);
    if (isSearching) {
      text.textContent = describeSearch();
      return;
    }
    if (hasNoWay) {
      text.textContent = 'No path. The walls cut the mouse off.';
      return;
    }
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
    if (search || isWalking) return '';
    if (isCutOff)
      return 'The walls cut the mouse off from the cheese, so no number of lives will do.';
    if (!yours || !samePoint(yours[yours.length - 1], puzzle.cheese)) {
      // Said aloud by a screen reader when the answer arrives; the search itself plays in silence.
      if (!paths.solver) return '';
      const score = evaluatePath(puzzle, paths.solver);
      return (
        'The solver starts with ' +
        lives(score.lives) +
        ' and takes ' +
        moves(score.moves) +
        '. Walk a path of your own to compare.'
      );
    }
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
    // A size being typed is left alone, so the search playing back does not wipe it.
    for (const [name, value] of [
      ['cols', puzzle.cols],
      ['rows', puzzle.rows],
    ]) {
      if (document.activeElement !== part(name)) part(name).value = value;
    }
    // Each slider goes up to the squares the other pieces leave free.
    const free =
      capacity(puzzle) - countOf(puzzle, CAT) - countOf(puzzle, CRUMB) - countOf(puzzle, WALL);
    for (const [name, kind] of SLIDERS) {
      const count = countOf(puzzle, kind);
      part(name).max = count + free;
      part(name).value = count;
      part(name + '-count').textContent = count;
    }
    part('walls-control').hidden = level !== 'advanced';
    part('hint-kinds').textContent =
      level === 'advanced'
        ? 'empty, cat, crumb and wall, which the mouse cannot walk through'
        : 'empty, cat and crumb';
    part('zoom').textContent = Math.round((squarePx / FIT_SQUARE) * 100) + '%';
    draw();
    describePath('solver');
    describePath('yours');
    part('verdict').textContent = verdict();
    part('verdict').classList.toggle('problem', Boolean(message));
    part('solve').textContent = search || isWalking ? 'Skip to the answer' : 'Find a path';
    board.classList.toggle('searching', Boolean(search));
  }

  function clearPaths() {
    walkNumber++;
    search = null;
    isWalking = false;
    isCutOff = false;
    paths = { solver: null, yours: null };
    shown = { solver: 0, yours: 0 };
    message = '';
  }

  /* Every change to the puzzle goes through here: the old paths no longer apply. */
  function puzzleChanged() {
    clearPaths();
    refresh();
  }

  /* Advanced puts walls on the board as it stands; Basic takes them all away. */
  function setLevel(chosen) {
    level = chosen;
    const squares = puzzle.cols * puzzle.rows;
    if (level === 'advanced') setWalls(puzzle, Math.round(squares * WALL_SHARE));
    else setCount(puzzle, WALL, 0);
    puzzleChanged();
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

  /*
   * Plays the search back: the numbers appear in the order the solver wrote
   * them, spreading out from the cheese. When the mouse's square has its
   * number the pieces go back to normal and she walks the path. When walls cut
   * her off, the numbers stop short of her and there is no walk.
   */
  function playSearch(answer) {
    const thisWalk = ++walkNumber;
    const { writes } = answer;
    const wait = Math.min(SLOWEST_WRITE, SEARCH_TIME / writes.length);
    const tick = Math.max(SHORTEST_TICK, wait);
    const writesPerTick = Math.max(1, Math.round(tick / wait));
    paths.solver = null;
    search = { writes, count: 1, path: answer.path };
    const step = () => {
      if (thisWalk !== walkNumber || !board.isConnected) return; // cut short, or the page was left
      if (search.count >= writes.length) {
        if (!answer.path) return showAnswer(null);
        search = null;
        return walk(answer.path);
      }
      search.count = Math.min(writes.length, search.count + writesPerTick);
      refresh();
      setTimeout(step, search.count >= writes.length ? PAUSE_ON_ANSWER : tick);
    };
    refresh();
    setTimeout(step, SLOWEST_WRITE * 3); // the cheese's own 1 stays up a moment first
  }

  /* Shows the whole answer at once, without the search or the walk. No path means there is no way through. */
  function showAnswer(path) {
    walkNumber++;
    search = null;
    isWalking = false;
    isCutOff = !path;
    paths.solver = path;
    shown.solver = path ? path.length : 0;
    refresh();
  }

  /* Walks the solver's mouse along its path, a square at a time. */
  function walk(path) {
    const thisWalk = ++walkNumber;
    paths.solver = path;
    shown.solver = 1;
    isWalking = true;
    const wait = Math.max(FASTEST_STEP, Math.min(SLOWEST_STEP, WALK_TIME / path.length));
    const step = () => {
      if (thisWalk !== walkNumber || !board.isConnected) return; // cut short, or the page was left
      if (shown.solver >= path.length) isWalking = false;
      else shown.solver++;
      refresh();
      if (isWalking) setTimeout(step, wait);
    };
    step();
  }

  /* What is wrong with the solver's answer, or '' when it holds up. The page checks it by itself. */
  function problemWith(answer) {
    if (!answer.path)
      return canReachCheese(puzzle) ? 'The solver found no path, but there is one.' : '';
    const problem = checkPath(puzzle, answer.path);
    if (problem) return 'The solver returned a path that is not allowed. ' + problem;
    const needed = evaluatePath(puzzle, answer.path).lives;
    if (needed === answer.lives) return '';
    return 'The solver says ' + lives(answer.lives) + ', but its path needs ' + needed + '.';
  }

  function solve() {
    const isShowing = Boolean(search) || isWalking;
    walkNumber++;
    search = null;
    isWalking = false;
    isCutOff = false;
    const answer = new FewestLivesSolver(new Board(puzzle)).solve();
    message = problemWith(answer);
    if (message) {
      paths.solver = null;
      refresh();
      return;
    }
    // A second press while the answer is on its way skips to the end of it,
    // and so does asking the browser for less motion.
    const wantsLessMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (isShowing || wantsLessMotion) showAnswer(answer.path);
    else playSearch(answer);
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
      cellAt(puzzle, next.x, next.y) === WALL ||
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
    if (!square || event.button !== 0 || search) return;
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
      const order = CLICK_ORDER[level];
      puzzle.cells[index] = order[(order.indexOf(puzzle.cells[index]) + 1) % order.length];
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
    if (search || isWalking) return;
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
  for (const button of holder.querySelectorAll('[name="cc-level"]')) {
    button.addEventListener('change', () => setLevel(button.value));
  }
  for (const [name, kind] of SLIDERS) {
    part(name).addEventListener('input', () => {
      const count = Number(part(name).value);
      if (kind === WALL) setWalls(puzzle, count);
      else setCount(puzzle, kind, count);
      puzzleChanged();
    });
  }
  part('shuffle').addEventListener('click', () => {
    randomize(puzzle, {
      cats: countOf(puzzle, CAT),
      crumbs: countOf(puzzle, CRUMB),
      walls: countOf(puzzle, WALL),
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
