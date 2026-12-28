import {
  CAT,
  CRUMB,
  EMPTY,
  MAX_SIZE,
  MIN_SIZE,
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
} from './puzzle.js';
import { Board } from './board.js';
import { FewestLivesSolver, FewestMovesSolver } from './solvers.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const UNIT = 100; // one square, in drawing units
const PAD = 4; // room around the grid for the border stroke
const ARM = 28; // length of each arm of the grid crosses
const MIN_ZOOM = 16;
const MAX_ZOOM = 160;
const EMOJI = { [CAT]: '🐱', [CRUMB]: '🍪', mouse: '🐁', cheese: '🧀' };
const NEXT_KIND = { [EMPTY]: CAT, [CAT]: CRUMB, [CRUMB]: EMPTY };

// Each path gets its own colour and a small sideways shift, so paths that share
// squares stay visible next to each other.
const PATHS = {
  lives: { label: 'fewest-lives', shift: -11, Solver: FewestLivesSolver },
  moves: { label: 'fewest-moves', shift: 11, Solver: FewestMovesSolver },
  yours: { label: 'your', shift: 0 },
};

const $ = (id) => document.getElementById(id);
const board = $('board');
const boardWrap = $('board-wrap');

let puzzle = createPuzzle(8, 5);
let cellPx = 80;
let paths = { lives: null, moves: null, yours: null };
let shown = { lives: 0, moves: 0, yours: 0 }; // how many steps of each path are drawn
let startLives = {}; // the starting lives each solver reported
let running = null; // the path being animated, if any
let runId = 0;
let hover = null;
let drag = null;
let pressed = null;

// ---------- drawing ----------

function svg(name, attrs = {}, text) {
  const node = document.createElementNS(SVG_NS, name);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  if (text !== undefined) node.textContent = text;
  return node;
}

const centre = (point) => ({ x: point.x * UNIT + UNIT / 2, y: point.y * UNIT + UNIT / 2 });

function gridOutline() {
  const width = puzzle.cols * UNIT;
  const height = puzzle.rows * UNIT;
  let d = `M0 0H${width}V${height}H0Z`;
  for (let j = 0; j <= puzzle.rows; j++) {
    for (let i = 0; i <= puzzle.cols; i++) {
      const x = i * UNIT;
      const y = j * UNIT;
      const onSide = i === 0 || i === puzzle.cols;
      const onTopOrBottom = j === 0 || j === puzzle.rows;
      if (onSide && onTopOrBottom) continue;
      if (!onSide) d += `M${x} ${Math.max(0, y - ARM)}V${Math.min(height, y + ARM)}`;
      if (!onTopOrBottom) d += `M${Math.max(0, x - ARM)} ${y}H${Math.min(width, x + ARM)}`;
    }
  }
  return d;
}

function drawPath(kind) {
  const path = paths[kind];
  if (!path) return;
  const { shift } = PATHS[kind];
  const points = path.slice(0, shown[kind]).map((point) => {
    const c = centre(point);
    return `${c.x + shift},${c.y + shift}`;
  });
  const [startX, startY] = points[0].split(',');
  board.append(svg('circle', { class: `path-end ${kind}`, cx: startX, cy: startY, r: 9 }));
  if (points.length > 1)
    board.append(svg('polyline', { class: `path ${kind}`, points: points.join(' ') }));

  // An arrowhead halfway along each step shows which way the mouse is heading.
  for (let i = 1; i < shown[kind]; i++) {
    const from = centre(path[i - 1]);
    const to = centre(path[i]);
    const x = (from.x + to.x) / 2 + shift;
    const y = (from.y + to.y) / 2 + shift;
    const angle = (Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI;
    board.append(
      svg('polygon', {
        class: `path-arrow ${kind}`,
        points: '-9,-13 12,0 -9,13',
        transform: `translate(${x} ${y}) rotate(${angle})`,
      })
    );
  }
}

// The lives a path starts with: what its solver reported, or else the fewest it needs.
function livesFor(kind) {
  return startLives[kind] ?? evaluatePath(puzzle, paths[kind]).lives;
}

function drawToken(name, point, extraClass = '') {
  const c = centre(point);
  const node = svg('text', { x: c.x, y: c.y, class: extraClass }, EMOJI[name]);
  board.append(node);
  return node;
}

function render() {
  const width = puzzle.cols * UNIT;
  const height = puzzle.rows * UNIT;
  board.setAttribute('viewBox', `${-PAD} ${-PAD} ${width + PAD * 2} ${height + PAD * 2}`);
  board.style.width = `${puzzle.cols * cellPx}px`;
  board.style.height = `${puzzle.rows * cellPx}px`;
  board.replaceChildren();

  const target = drag ? drag.over : hover;
  if (target) {
    board.append(
      svg('rect', {
        class: drag ? 'hover drop' : 'hover',
        x: target.x * UNIT,
        y: target.y * UNIT,
        width: UNIT,
        height: UNIT,
      })
    );
  }
  board.append(svg('path', { class: 'grid', d: gridOutline() }));

  for (let y = 0; y < puzzle.rows; y++) {
    for (let x = 0; x < puzzle.cols; x++) {
      const kind = cellAt(puzzle, x, y);
      if (kind !== EMPTY) drawToken(kind, { x, y });
    }
  }

  for (const kind of Object.keys(PATHS)) drawPath(kind);

  // While a path is walked, a second mouse runs along it and the real one fades.
  const walker = running ?? (paths.yours ? 'yours' : null);
  const walkerAt = walker ? paths[walker][shown[walker] - 1] : null;
  const walkerAway = walkerAt && !samePoint(walkerAt, puzzle.mouse);

  if (!(drag && drag.token === 'cheese')) drawToken('cheese', puzzle.cheese);
  if (!(drag && drag.token === 'mouse')) drawToken('mouse', puzzle.mouse, walkerAway ? 'dim' : '');
  if (walkerAway) drawToken('mouse', walkerAt);
  if (drag) drawToken(drag.token, drag.over, 'dragging');
}

// ---------- results ----------

function describe(kind) {
  const path = paths[kind];
  const node = $(`result-${kind}`);
  node.classList.toggle('idle', !path);
  if (!path) {
    node.textContent = kind === 'yours' ? 'Use the arrow keys to walk a path.' : 'Not solved yet.';
    return;
  }
  const step = shown[kind] - 1;
  const score = evaluatePath(puzzle, path);
  const start = livesFor(kind);
  const lives = `${start} ${start === 1 ? 'life' : 'lives'}`;
  if (running === kind) {
    const left = Math.max(0, score.livesAfter[step] - score.lives + start);
    node.textContent = `Starts with ${lives} · move ${step} of ${score.moves} · ${left} left`;
    return;
  }
  const moves = `${score.moves} ${score.moves === 1 ? 'move' : 'moves'}`;
  const arrived = samePoint(path[path.length - 1], puzzle.cheese);
  node.textContent = arrived ? `${lives} · ${moves}` : `${lives} · ${moves} so far`;
}

function samePath(a, b) {
  return a.length === b.length && a.every((point, i) => samePoint(point, b[i]));
}

function compareText() {
  if (running || !paths.lives || !paths.moves) return '';
  const lives = { lives: livesFor('lives'), moves: paths.lives.length - 1 };
  const moves = { lives: livesFor('moves'), moves: paths.moves.length - 1 };
  if (samePath(paths.lives, paths.moves)) return 'Both solvers chose the same path.';
  if (lives.lives === moves.lives && lives.moves === moves.moves) {
    return 'The paths differ, but they need the same lives and the same number of moves.';
  }
  const savedLives = moves.lives - lives.lives;
  const extraMoves = lives.moves - moves.moves;
  const livesPart =
    savedLives === 0
      ? 'needs the same lives'
      : `needs ${savedLives} fewer ${savedLives === 1 ? 'life' : 'lives'}`;
  const movesPart =
    extraMoves === 0
      ? 'takes the same number of moves'
      : `takes ${extraMoves} more ${extraMoves === 1 ? 'move' : 'moves'}`;
  return `The paths differ. The fewest-lives path ${livesPart} and ${movesPart}.`;
}

function updateResults() {
  for (const kind of Object.keys(PATHS)) describe(kind);
  $('compare').textContent = compareText();
}

function setStatus(message) {
  $('status').textContent = message;
}

// ---------- controls ----------

function syncControls() {
  $('cols').value = puzzle.cols;
  $('rows').value = puzzle.rows;
  const cats = countOf(puzzle, CAT);
  const crumbs = countOf(puzzle, CRUMB);
  $('cats').max = capacity(puzzle) - crumbs;
  $('cats').value = cats;
  $('cats-out').textContent = cats;
  $('crumbs').max = capacity(puzzle) - cats;
  $('crumbs').value = crumbs;
  $('crumbs-out').textContent = crumbs;
  $('zoom-out-label').textContent = `${Math.round((cellPx / 80) * 100)}%`;
}

function clearPaths() {
  runId++;
  running = null;
  paths = { lives: null, moves: null, yours: null };
  shown = { lives: 0, moves: 0, yours: 0 };
  startLives = {};
  setStatus('');
}

// Every change to the puzzle goes through here: old paths no longer apply.
function puzzleChanged() {
  clearPaths();
  refresh();
}

function refresh() {
  syncControls();
  render();
  updateResults();
}

function setZoom(px) {
  cellPx = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, px));
  syncControls();
  render();
}

function fitZoom() {
  const room = 44; // padding inside the board area
  const byWidth = (boardWrap.clientWidth - room) / puzzle.cols;
  const byHeight = (boardWrap.clientHeight - room) / puzzle.rows;
  setZoom(Math.min(byWidth, byHeight, 110));
}

function setSize(cols, rows) {
  const clamp = (value, fallback) =>
    Number.isFinite(value) ? Math.max(MIN_SIZE, Math.min(MAX_SIZE, Math.round(value))) : fallback;
  cols = clamp(cols, puzzle.cols);
  rows = clamp(rows, puzzle.rows);
  if (cols !== puzzle.cols || rows !== puzzle.rows) {
    puzzle = resize(puzzle, cols, rows);
    clearPaths();
    refresh();
    fitZoom();
    return;
  }
  refresh();
}

for (const id of ['cols', 'rows']) {
  $(id).min = MIN_SIZE;
  $(id).max = MAX_SIZE;
  $(id).addEventListener('change', () => setSize(Number($('cols').value), Number($('rows').value)));
}

for (const button of document.querySelectorAll('.stepper button')) {
  button.addEventListener('click', () => {
    const step = Number(button.dataset.step);
    const isCols = button.dataset.for === 'cols';
    setSize(puzzle.cols + (isCols ? step : 0), puzzle.rows + (isCols ? 0 : step));
  });
}

for (const [id, kind] of [
  ['cats', CAT],
  ['crumbs', CRUMB],
]) {
  $(id).addEventListener('input', () => {
    setCount(puzzle, kind, Number($(id).value));
    puzzleChanged();
  });
}

$('randomize').addEventListener('click', () => {
  randomize(puzzle, {
    cats: countOf(puzzle, CAT),
    crumbs: countOf(puzzle, CRUMB),
    moveTokens: $('move-tokens').checked,
  });
  puzzleChanged();
});

$('clear-paths').addEventListener('click', () => {
  clearPaths();
  refresh();
});

$('zoom-in').addEventListener('click', () => setZoom(cellPx * 1.2));
$('zoom-out').addEventListener('click', () => setZoom(cellPx / 1.2));
$('zoom-fit').addEventListener('click', fitZoom);

boardWrap.addEventListener(
  'wheel',
  (event) => {
    if (!event.ctrlKey) return;
    event.preventDefault();
    setZoom(cellPx * (event.deltaY < 0 ? 1.1 : 1 / 1.1));
  },
  { passive: false }
);

// ---------- solving and animation ----------

function animate(kind, path) {
  const id = ++runId;
  paths[kind] = path;
  shown[kind] = 1;
  running = kind;
  const delay = Math.max(40, Math.min(180, 4000 / path.length));
  const tick = () => {
    if (id !== runId) return;
    if (shown[kind] >= path.length) running = null;
    else shown[kind]++;
    render();
    updateResults();
    if (running) setTimeout(tick, delay);
  };
  tick();
}

async function solve(kind) {
  const { label, Solver } = PATHS[kind];
  setStatus('');
  // An animation cut short still leaves its whole path drawn.
  if (running) shown[running] = paths[running].length;
  running = null;
  runId++;
  const reject = (message) => {
    paths[kind] = null;
    delete startLives[kind];
    refresh();
    setStatus(message);
  };
  let answer;
  try {
    answer = await new Solver(new Board(puzzle)).solve();
  } catch (error) {
    console.error(error);
    return reject(`The ${label} solver threw an error: ${error.message}`);
  }
  if (answer == null) {
    return reject(`The ${label} solver has not returned an answer yet. Write it in solvers.js.`);
  }
  const problem = checkPath(puzzle, answer.path);
  if (problem) return reject(`The ${label} solver returned a path that is not valid. ${problem}`);
  if (!Number.isInteger(answer.lives) || answer.lives < 1) {
    return reject(
      `The ${label} solver must return its starting lives as a whole number of 1 or more.`
    );
  }

  // The path is scored again here, so a wrong starting number is caught.
  const score = evaluatePath(puzzle, answer.path);
  startLives[kind] = answer.lives;
  if (answer.lives < score.lives) {
    const diesAt = score.livesAfter.findIndex((left) => left - score.lives + answer.lives < 1);
    setStatus(
      `The ${label} solver starts the mouse with ${answer.lives}, but this path needs ${score.lives}: ` +
        `the mouse dies at move ${diesAt}.`
    );
  } else if (answer.lives > score.lives) {
    setStatus(
      `The ${label} solver starts the mouse with ${answer.lives}, but this path only needs ${score.lives}.`
    );
  }
  animate(kind, answer.path);
}

$('solve-lives').addEventListener('click', () => solve('lives'));
$('solve-moves').addEventListener('click', () => solve('moves'));

// ---------- editing the board ----------

function cellFromEvent(event) {
  const box = board.getBoundingClientRect();
  const scale = box.width / (puzzle.cols * UNIT + PAD * 2);
  const x = Math.floor(((event.clientX - box.left) / scale - PAD) / UNIT);
  const y = Math.floor(((event.clientY - box.top) / scale - PAD) / UNIT);
  return inBounds(puzzle, x, y) ? { x, y } : null;
}

function tokenAt(cell) {
  if (samePoint(cell, puzzle.mouse)) return 'mouse';
  if (samePoint(cell, puzzle.cheese)) return 'cheese';
  return null;
}

board.addEventListener('pointerdown', (event) => {
  board.focus();
  const cell = cellFromEvent(event);
  if (!cell || event.button !== 0) return;
  const token = tokenAt(cell);
  if (token) {
    drag = { token, over: cell };
    board.setPointerCapture(event.pointerId);
    board.style.cursor = 'grabbing';
    render();
  } else {
    pressed = cell;
  }
});

board.addEventListener('pointermove', (event) => {
  const cell = cellFromEvent(event);
  if (drag) {
    // The token cannot land on the other token, so it stays over the last free square.
    const other = drag.token === 'mouse' ? puzzle.cheese : puzzle.mouse;
    if (cell && !samePoint(cell, other) && !samePoint(cell, drag.over)) {
      drag.over = cell;
      render();
    }
    return;
  }
  board.style.cursor = cell && tokenAt(cell) ? 'grab' : 'pointer';
  if ((cell && hover && samePoint(cell, hover)) || (!cell && !hover)) return;
  hover = cell;
  render();
});

board.addEventListener('pointerup', (event) => {
  const cell = cellFromEvent(event);
  if (drag) {
    const { token, over } = drag;
    drag = null;
    board.style.cursor = 'grab';
    if (samePoint(over, puzzle[token])) return render();
    puzzle[token] = over;
    puzzle.cells[indexOf(puzzle, over.x, over.y)] = EMPTY;
    return puzzleChanged();
  }
  if (pressed && cell && samePoint(pressed, cell)) {
    const index = indexOf(puzzle, cell.x, cell.y);
    puzzle.cells[index] = NEXT_KIND[puzzle.cells[index]];
    puzzleChanged();
  }
  pressed = null;
});

board.addEventListener('pointercancel', () => {
  drag = null;
  pressed = null;
  render();
});

board.addEventListener('pointerleave', () => {
  if (drag || !hover) return;
  hover = null;
  render();
});

// ---------- walking your own path ----------

const KEY_STEPS = {
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
};

document.addEventListener('keydown', (event) => {
  if (event.target instanceof HTMLInputElement || event.ctrlKey || event.metaKey || event.altKey)
    return;
  const step = KEY_STEPS[event.key];
  if (!step && event.key !== 'Backspace') return;
  event.preventDefault();
  if (running) return;

  if (event.key === 'Backspace') {
    if (!paths.yours) return;
    paths.yours.pop();
    if (paths.yours.length < 2) paths.yours = null;
  } else {
    const path = paths.yours ?? [{ ...puzzle.mouse }];
    const last = path[path.length - 1];
    const next = { x: last.x + step.x, y: last.y + step.y };
    if (samePoint(last, puzzle.cheese) || !inBounds(puzzle, next.x, next.y)) return;
    path.push(next);
    paths.yours = path;
  }
  shown.yours = paths.yours ? paths.yours.length : 0;
  render();
  updateResults();
});

// ---------- start ----------

randomize(puzzle, { cats: 14, crumbs: 7 });
refresh();
fitZoom();
