// Draws the Cat and Crumbs board as an SVG picture: the grid, the pieces, the
// numbers of a search under way, and the paths with an arrowhead on every
// step. It draws what it is given and keeps nothing between calls.
import { EMPTY, WALL, cellAt, inBounds, samePoint } from './puzzle.js';

const SVG = 'http://www.w3.org/2000/svg';
const UNIT = 100; // one square, in drawing units
const EDGE = 4; // room round the grid for its outline
const ARM = 28; // how far each cross of the grid reaches along a line
const WALL_INSET = 9; // the gap between a wall and the edge of its square
const PICTURES = { cat: '🐱', crumb: '🍪', mouse: '🐁', cheese: '🧀' };

// A path is drawn a little off the middle of its squares, each kind to its own
// side, so two paths over the same squares can both be seen.
const SHIFT = { solver: -11, yours: 11 };
// While a search is on show, the piece on a numbered square moves to the
// square's top left corner, out of the number's way.
const CORNER = 27;

function shape(name, attributes = {}, text) {
  const node = document.createElementNS(SVG, name);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  if (text !== undefined) node.textContent = text;
  return node;
}

const middleOf = (square) => ({ x: square.x * UNIT + UNIT / 2, y: square.y * UNIT + UNIT / 2 });

/* The outline of the board, and a cross at every corner where four squares meet. */
function gridLines(puzzle) {
  const width = puzzle.cols * UNIT;
  const height = puzzle.rows * UNIT;
  let lines = `M0 0H${width}V${height}H0Z`;
  for (let row = 0; row <= puzzle.rows; row++) {
    for (let column = 0; column <= puzzle.cols; column++) {
      const x = column * UNIT;
      const y = row * UNIT;
      const onSide = column === 0 || column === puzzle.cols;
      const onTopOrBottom = row === 0 || row === puzzle.rows;
      if (onSide && onTopOrBottom) continue;
      if (!onSide) lines += `M${x} ${Math.max(0, y - ARM)}V${Math.min(height, y + ARM)}`;
      if (!onTopOrBottom) lines += `M${Math.max(0, x - ARM)} ${y}H${Math.min(width, x + ARM)}`;
    }
  }
  return lines;
}

function drawPicture(board, name, square, className = '') {
  const middle = middleOf(square);
  board.append(shape('text', { x: middle.x, y: middle.y, class: className }, PICTURES[name]));
}

function drawInCorner(board, name, square) {
  const at = { x: square.x * UNIT + CORNER, y: square.y * UNIT + CORNER };
  board.append(shape('text', { x: at.x, y: at.y, class: 'in-corner' }, PICTURES[name]));
}

const squareBox = (square, className) =>
  shape('rect', {
    class: className,
    x: square.x * UNIT,
    y: square.y * UNIT,
    width: UNIT,
    height: UNIT,
  });

/* A solid block. The rest of the grid shows round it. */
function drawWall(board, square) {
  board.append(
    shape('rect', {
      class: 'wall',
      x: square.x * UNIT + WALL_INSET,
      y: square.y * UNIT + WALL_INSET,
      width: UNIT - WALL_INSET * 2,
      height: UNIT - WALL_INSET * 2,
      rx: 10,
    })
  );
}

/* A tint on every square the search has numbered, darker on the one just written and on the route once it is found. */
function drawReached(board, search) {
  for (const { square } of search.numbers.values()) {
    const isMarked =
      samePoint(square, search.latest.square) ||
      search.route.some((step) => samePoint(step, square));
    board.append(squareBox(square, isMarked ? 'reached marked' : 'reached'));
  }
}

/* The numbers themselves, and an outline round the square the latest one was worked out from. */
function drawNumbers(board, search) {
  for (const { square, lives } of search.numbers.values()) {
    const middle = middleOf(square);
    const isLatest = samePoint(square, search.latest.square);
    board.append(
      shape(
        'text',
        { x: middle.x, y: middle.y + 8, class: isLatest ? 'lives latest' : 'lives' },
        lives
      )
    );
  }
  if (search.latest.nextStep) board.append(squareBox(search.latest.nextStep, 'worked-from'));
}

/* The first `count` squares of a path: a dot where it starts, a line, and an arrowhead halfway along each step. */
function drawPath(board, kind, path, count) {
  const shift = SHIFT[kind];
  const points = path.slice(0, count).map((square) => {
    const middle = middleOf(square);
    return { x: middle.x + shift, y: middle.y + shift };
  });
  board.append(
    shape('circle', { class: 'path-start ' + kind, cx: points[0].x, cy: points[0].y, r: 9 })
  );
  if (points.length < 2) return;
  board.append(
    shape('polyline', {
      class: 'path ' + kind,
      points: points.map((point) => point.x + ',' + point.y).join(' '),
    })
  );
  for (let i = 1; i < points.length; i++) {
    const from = points[i - 1];
    const to = points[i];
    const turn = (Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI;
    board.append(
      shape('polygon', {
        class: 'path-arrow ' + kind,
        points: '-9,-13 12,0 -9,13',
        transform: `translate(${(from.x + to.x) / 2} ${(from.y + to.y) / 2}) rotate(${turn})`,
      })
    );
  }
}

/*
 * Draws everything.
 *   puzzle     the board and its pieces
 *   paths      { solver, yours }: each a list of squares, or null
 *   shown      how many squares of each path to draw
 *   isWalking  the solver's mouse is on its way along its path
 *   hover      the square under the pointer, or null
 *   drag       { token, over } while the mouse or the cheese is being moved, or null
 *   search     a search being played back, or null:
 *                numbers  what is written so far: name of square -> { square, lives }
 *                latest   the number just written: { square, lives, nextStep }
 *                route    the squares of the path, once the search has found it; empty until then
 */
export function drawBoard(board, { puzzle, paths, shown, isWalking, hover, drag, search }) {
  const width = puzzle.cols * UNIT;
  const height = puzzle.rows * UNIT;
  board.setAttribute('viewBox', `${-EDGE} ${-EDGE} ${width + EDGE * 2} ${height + EDGE * 2}`);
  board.replaceChildren();

  const pieces = [];
  puzzle.cells.forEach((kind, index) => {
    const square = { x: index % puzzle.cols, y: Math.floor(index / puzzle.cols) };
    if (kind === WALL) drawWall(board, square);
    else if (kind !== EMPTY) pieces.push({ kind, square });
  });

  // The highlight goes over the walls, which would hide it.
  const lit = drag ? drag.over : hover;
  if (lit) {
    const onWall = cellAt(puzzle, lit.x, lit.y) === WALL ? ' on-wall' : '';
    board.append(squareBox(lit, (drag ? 'lit drop' : 'lit') + onWall));
  }
  if (search) drawReached(board, search);
  board.append(shape('path', { class: 'grid-lines', d: gridLines(puzzle) }));

  const isNumbered = (square) => Boolean(search) && search.numbers.has(square.x + ',' + square.y);
  const drawPiece = (name, square) =>
    isNumbered(square) ? drawInCorner(board, name, square) : drawPicture(board, name, square);

  for (const { kind, square } of pieces) drawPiece(kind, square);
  if (search) {
    drawPiece('cheese', puzzle.cheese);
    drawPiece('mouse', puzzle.mouse);
    drawNumbers(board, search);
    return; // nothing is dragged or walked while a search is on show
  }
  for (const kind of Object.keys(paths)) {
    if (paths[kind]) drawPath(board, kind, paths[kind], shown[kind]);
  }

  // A mouse that has walked away is drawn where it has got to, and the square it left shows a faded one.
  const walker = isWalking ? 'solver' : paths.yours ? 'yours' : null;
  const walkerAt = walker ? paths[walker][shown[walker] - 1] : null;
  const hasLeft = Boolean(walkerAt) && !samePoint(walkerAt, puzzle.mouse);

  if (!(drag && drag.token === 'cheese')) drawPicture(board, 'cheese', puzzle.cheese);
  if (!(drag && drag.token === 'mouse'))
    drawPicture(board, 'mouse', puzzle.mouse, hasLeft ? 'faded' : '');
  if (hasLeft) drawPicture(board, 'mouse', walkerAt);
  if (drag) drawPicture(board, drag.token, drag.over, 'dragged');
}

/* The square of the board under a pointer event, or null when it is off the grid. */
export function squareUnder(board, puzzle, event) {
  const box = board.getBoundingClientRect();
  const scale = box.width / (puzzle.cols * UNIT + EDGE * 2);
  const x = Math.floor(((event.clientX - box.left) / scale - EDGE) / UNIT);
  const y = Math.floor(((event.clientY - box.top) / scale - EDGE) / UNIT);
  return inBounds(puzzle, x, y) ? { x, y } : null;
}
