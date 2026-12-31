// Draws the Snake board as an SVG picture: the grid, the way the bot has
// found, the apple and the snake. It draws what it is given and keeps nothing
// between calls. The colours are in lab-snake.css.
const SVG = 'http://www.w3.org/2000/svg';
const UNIT = 100; // one square, in drawing units
const EDGE = 4; // room round the grid for its outline

function shape(name, attributes) {
  const node = document.createElementNS(SVG, name);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  return node;
}

const middleOf = (square) => ({ x: square.x * UNIT + UNIT / 2, y: square.y * UNIT + UNIT / 2 });

/* The point a share of the way from one point to another. */
const between = (from, to, share) => ({
  x: from.x + (to.x - from.x) * share,
  y: from.y + (to.y - from.y) * share,
});

const pointList = (points) => points.map((point) => point.x + ',' + point.y).join(' ');

function drawGrid(board, cols, rows) {
  const width = cols * UNIT;
  const height = rows * UNIT;
  let lines = '';
  for (let x = UNIT; x < width; x += UNIT) lines += `M${x} 0V${height}`;
  for (let y = UNIT; y < height; y += UNIT) lines += `M0 ${y}H${width}`;
  board.append(shape('path', { class: 'grid-lines', d: lines }));
  board.append(shape('rect', { class: 'outline', x: 0, y: 0, width, height, rx: 6 }));
}

/* A round apple with a stalk and one leaf. */
function drawApple(board, square) {
  const { x, y } = middleOf(square);
  board.append(
    shape('circle', { class: 'apple', cx: x, cy: y + 7, r: 27 }),
    shape('path', { class: 'stalk', d: `M${x} ${y - 18}q1 -12 9 -17` }),
    shape('path', { class: 'leaf', d: `M${x - 2} ${y - 23}q-20 2 -22 -15q19 -3 22 15z` })
  );
}

/*
 * The middle of each square of the snake, head first. While it slides, the
 * head is part of the way into its new square and the tail part of the way out of its old one.
 */
function snakePoints(snake, slide) {
  const points = snake.map(middleOf);
  if (!slide) return points;
  const last = points[points.length - 1];
  if (slide.leaving) points.push(between(middleOf(slide.leaving), last, slide.progress));
  points[0] = between(points[1], points[0], slide.progress);
  return points;
}

function drawSnake(board, game, slide) {
  const points = snakePoints(game.snake, slide);
  board.append(shape('polyline', { class: 'snake', points: pointList(points) }));
  const [head] = points;
  const turn = (Math.atan2(game.heading.y, game.heading.x) * 180) / Math.PI;
  const face = shape('g', { transform: `translate(${head.x} ${head.y}) rotate(${turn})` });
  face.append(
    shape('rect', { class: 'head', x: -38, y: -38, width: 76, height: 76, rx: 24 }),
    shape('circle', { class: 'eye', cx: 14, cy: -16, r: 7 }),
    shape('circle', { class: 'eye', cx: 14, cy: 16, r: 7 })
  );
  board.append(face);
}

/*
 * Draws everything.
 *   game   the board, the snake and the apple (see game.js)
 *   slide  the move being drawn, or null when the snake stands still:
 *            leaving   the square the tail is on its way out of, or null when it grew
 *            ate       the move ended on an apple
 *            progress  how much of the move is drawn, from 0 to 1
 *   plan   the way to the apple the bot found, or null:
 *            squares   the squares along it, from where the head was
 *            isTaken   the bot is going that way, rather than waiting for room
 */
export function drawBoard(board, { game, slide, plan }) {
  const width = game.cols * UNIT + EDGE * 2;
  const height = game.rows * UNIT + EDGE * 2;
  board.setAttribute('viewBox', `${-EDGE} ${-EDGE} ${width} ${height}`);
  board.replaceChildren();
  drawGrid(board, game.cols, game.rows);
  if (plan)
    board.append(
      shape('polyline', {
        class: plan.isTaken ? 'way taken' : 'way waiting',
        points: pointList(plan.squares.map(middleOf)),
      })
    );
  // An apple stays in sight until the head has slid onto it. Only then is the next one shown.
  const apple = slide?.ate ? game.snake[0] : game.apple;
  if (apple) drawApple(board, apple);
  drawSnake(board, game, slide);
}
