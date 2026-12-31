// Cat and Crumbs as it appears in the Lab: the board, the few controls, the search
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
import { recall, remember } from './memory.js';

const START = { cols: 8, rows: 5, cats: 14, crumbs: 7 };
const WALL_SHARE = 0.2; // how much of the board is walls when Advanced is chosen
// The board is always drawn as large as fits, with squares between these sizes in pixels. Under
// the smallest a finger cannot pick out one square, so a wide board scrolls sideways in its frame.
const SMALLEST_SQUARE = 34;
const LARGEST_SQUARE = 92;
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

// The board comes first and the controls are few. There are two ways to use the
// board, and one switch between them. In Play, pressing a square walks the mouse
// there. In Edit, pressing a square changes what is on it, and the settings that
// make a new puzzle are shown. So a visitor who only wants to play never meets
// the settings.
const MARKUP = `
<div class="cc">
  <div class="cc-top">
    <span class="lab-choice" role="radiogroup" aria-label="What pressing the board does">
      <label><input type="radio" name="cc-mode" value="play" checked><span>Play</span></label>
      <label><input type="radio" name="cc-mode" value="edit"><span>Edit</span></label>
    </span>
    <button class="btn small" type="button" data-part="solve">Find a path</button>
    <button class="btn small" type="button" data-part="shuffle" hidden>New puzzle</button>
  </div>
  <div class="lab-controls" data-part="settings" hidden>
    <fieldset class="lab-group">
      <legend class="mono">Level</legend>
      <span class="lab-choice">
        <label><input type="radio" name="cc-level" value="basic" checked><span>Basic</span></label>
        <label><input type="radio" name="cc-level" value="advanced"><span>With walls</span></label>
      </span>
    </fieldset>
    <fieldset class="lab-group">
      <legend class="mono">Size</legend>
      <label>Width
        <span class="lab-stepper">
          <button type="button" data-step="-1" data-for="cols" aria-label="Narrower">−</button>
          <output data-part="cols"></output>
          <button type="button" data-step="1" data-for="cols" aria-label="Wider">+</button>
        </span>
      </label>
      <label>Height
        <span class="lab-stepper">
          <button type="button" data-step="-1" data-for="rows" aria-label="Shorter">−</button>
          <output data-part="rows"></output>
          <button type="button" data-step="1" data-for="rows" aria-label="Taller">+</button>
        </span>
      </label>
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
    </fieldset>
  </div>
  <div class="cc-board-frame panel pop">
    <svg class="cc-board" tabindex="0" role="group" aria-label="The puzzle board. Arrow keys walk your own path." data-part="board"></svg>
  </div>
  <p class="cc-hint muted" data-part="hint"></p>
  <div class="cc-results">
    <div class="cc-result panel"><h2 class="mono"><i class="cc-dot solver"></i>The solver's path</h2><p data-part="result-solver"></p></div>
    <div class="cc-result panel"><h2 class="mono"><i class="cc-dot yours"></i>Your path</h2><p data-part="result-yours"></p>
      <div class="row" data-part="path-buttons">
        <button class="chip" type="button" data-part="back">Step back</button>
        <button class="chip" type="button" data-part="clear">Start again</button>
      </div>
    </div>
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
  let mode = 'play'; // or 'edit': what pressing a square of the board does
  let squarePx = LARGEST_SQUARE;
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
    part('cols').textContent = puzzle.cols;
    part('rows').textContent = puzzle.rows;
    const isEditing = mode === 'edit';
    part('settings').hidden = !isEditing;
    part('shuffle').hidden = !isEditing;
    part('solve').hidden = isEditing;
    // The two buttons for your own path are there only once you have walked a step.
    part('path-buttons').hidden = !paths.yours;
    board.classList.toggle('editing', isEditing);
    part('hint').replaceChildren(...hint());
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
    remember(puzzle, level, null);
    refresh();
  }

  /* One line on what pressing the board does now, in the words of the device in the visitor's hand. */
  function hint() {
    const press = window.matchMedia?.('(pointer: coarse)').matches ? 'Tap' : 'Click';
    const strong = (words) => {
      const mark = document.createElement('strong');
      mark.textContent = words;
      return mark;
    };
    if (mode === 'edit') {
      const kinds = level === 'advanced' ? 'empty, cat, crumb and wall' : 'empty, cat and crumb';
      return [
        strong(press),
        ' a square to switch it between ' + kinds + '. ',
        strong('Drag'),
        ' the mouse or the cheese to move them.',
      ];
    }
    const isTouch = press === 'Tap';
    return [
      strong(press),
      ' a square in line with the mouse to walk her there. Reach the cheese with the fewest lives: a cat takes 3 and a crumb gives 1.' +
        (isTouch ? '' : ' The arrow keys walk too.'),
    ];
  }

  function setMode(chosen) {
    mode = chosen;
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

  /* Draws the board as large as fits its frame. A board too wide for that scrolls sideways. */
  function fit() {
    const frame = board.parentElement;
    const style = getComputedStyle(frame);
    const room = frame.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
    squarePx = Math.max(SMALLEST_SQUARE, Math.min(LARGEST_SQUARE, room / puzzle.cols));
    refresh();
  }

  function setSize(cols, rows) {
    const within = (value, fallback) =>
      Number.isFinite(value) ? Math.max(MIN_SIZE, Math.min(MAX_SIZE, Math.round(value))) : fallback;
    cols = within(cols, puzzle.cols);
    rows = within(rows, puzzle.rows);
    if (cols !== puzzle.cols || rows !== puzzle.rows) {
      // A larger board gets more pieces and a smaller one fewer, so it stays as crowded as it was.
      const grown = (cols * rows) / (puzzle.cols * puzzle.rows);
      const counts = SLIDERS.map(([, kind]) => Math.round(countOf(puzzle, kind) * grown));
      puzzle = resize(puzzle, cols, rows);
      SLIDERS.forEach(([, kind], place) => {
        if (kind === WALL) setWalls(puzzle, counts[place]);
        else setCount(puzzle, kind, counts[place]);
      });
      clearPaths();
      remember(puzzle, level, null);
      fit();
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
    remember(puzzle, level, paths.yours);
    refresh();
  }

  /*
   * Walks towards a pressed square that is in line with the end of your path, as far as the
   * way is open. Pressing a square back along the path steps back to it.
   */
  function walkTowards(square) {
    const end = () => (paths.yours ? paths.yours[paths.yours.length - 1] : puzzle.mouse);
    const start = end();
    if (square.x !== start.x && square.y !== start.y) return;
    const step = { x: Math.sign(square.x - start.x), y: Math.sign(square.y - start.y) };
    while (!samePoint(end(), square)) {
      const before = end();
      walkYourself(step);
      if (samePoint(end(), before)) return; // the way is shut from here
    }
  }

  function stepBack() {
    if (!paths.yours) return;
    paths.yours.pop();
    if (paths.yours.length < 2) paths.yours = null;
    shown.yours = paths.yours ? paths.yours.length : 0;
    remember(puzzle, level, paths.yours);
    refresh();
  }

  const tokenOn = (square) =>
    samePoint(square, puzzle.mouse) ? 'mouse' : samePoint(square, puzzle.cheese) ? 'cheese' : null;

  board.addEventListener('pointerdown', (event) => {
    const square = squareUnder(board, puzzle, event);
    if (!square || event.button !== 0 || search) return;
    const token = mode === 'edit' && tokenOn(square);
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
    board.classList.toggle('over-token', Boolean(mode === 'edit' && square && tokenOn(square)));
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
    const wasPressed = pressed && square && samePoint(pressed, square);
    pressed = null;
    if (!wasPressed) return;
    if (mode === 'play') {
      if (!isWalking) walkTowards(square);
      return;
    }
    const index = indexOf(puzzle, square.x, square.y);
    const order = CLICK_ORDER[level];
    puzzle.cells[index] = order[(order.indexOf(puzzle.cells[index]) + 1) % order.length];
    puzzleChanged();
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
  for (const button of holder.querySelectorAll('[name="cc-mode"]')) {
    button.addEventListener('change', () => setMode(button.value));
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
    });
    puzzleChanged();
  });
  part('solve').addEventListener('click', solve);
  part('back').addEventListener('click', stepBack);
  part('clear').addEventListener('click', () => {
    paths.yours = null;
    shown.yours = 0;
    remember(puzzle, level, null);
    refresh();
  });

  // The puzzle is as the visitor left it, or a new one on a first visit.
  const left = recall();
  if (left) {
    puzzle = left.puzzle;
    level = left.level;
    paths.yours = left.yours;
    shown.yours = left.yours ? left.yours.length : 0;
    holder.querySelector('[name="cc-level"][value="' + level + '"]').checked = true;
  } else randomize(puzzle, { cats: START.cats, crumbs: START.crumbs });
  fit();

  // The board is fitted again when the window, or a phone turned on its side, changes the room it has.
  const watcher = new ResizeObserver(fit);
  watcher.observe(board.parentElement);

  return () => {
    walkNumber++; // stops a walk that is under way
    watcher.disconnect();
    holder.replaceChildren();
  };
}
