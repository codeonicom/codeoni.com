// Reads the game's picture into squares: where the head is, where the body is,
// and where the apples are.
//
// Everything here works from colour. The board is a checkerboard of two light
// greens, the snake is blue with white eyes, and an apple is red.
//
// A picture is what getImageData gives: { width, height, data }, with four
// numbers for each dot (red, green, blue and how solid it is).
//
// A square is { x, y }, counted from the top left.

// The lighter green of the checkerboard has this much green in it or more. The darker has less.
const LIGHT_GRASS = 212;
// A stretch of one green shorter than this many dots is only the blur where two squares meet.
const SHORTEST_STRETCH = 6;
// A board has at least this many dots along each side, and at least this many squares.
const SMALLEST_BOARD = 100;
const FEWEST_SQUARES = 3;
// Looking at every second dot, across and down, is plenty, and four times quicker.
const DOTS_APART = 2;

// The snake is on a square when this much of it is blue. It is a small share because the snake is thin at the tail.
const SNAKE_SHARE = 0.2;
// An apple fills over half of its square. The snake's red tongue is a sliver, far less than this.
const APPLE_SHARE = 0.25;
// The white of the two eyes covers about a seventh of a square. The mouth, open for an apple, has white
// teeth in it that cover about a fiftieth. With the eyes shut, the teeth must not be taken for them.
const EYES_SHARE = 0.08;

const isGrass = (red, green, blue) => green >= 190 && green > red + 25 && red > blue + 60;
const isSnake = (red, green, blue) => blue >= 130 && blue > green + 40 && blue > red + 60;
const isApple = (red, green, blue) => red >= 150 && red > green * 2 && red > blue * 2;
const isWhite = (red, green, blue) => red >= 225 && green >= 225 && blue >= 225;

// Finds the board, or returns null when there is none in the picture.
//
// Returns { left, top, square, cols, rows }. `square` is the side of a square in
// dots. The squares are measured, not assumed, because the game has boards of
// several sizes and draws them smaller in a small window.
export function findBoard(picture) {
  const edges = findEdges(picture);
  if (!edges) return null;

  const width = edges.right - edges.left;
  const height = edges.bottom - edges.top;
  if (width < SMALLEST_BOARD || height < SMALLEST_BOARD) return null;

  const side = usualStretch(picture, edges);
  if (!side) return null;
  const cols = Math.round(width / side);
  const rows = Math.round(height / side);
  if (cols < FEWEST_SQUARES || rows < FEWEST_SQUARES) return null;

  return { left: edges.left, top: edges.top, square: width / cols, cols, rows };
}

// The edges of the board: the first and last lines that are mostly board, across and down.
function findEdges({ width, height, data }) {
  const inRow = new Array(height).fill(0);
  const inCol = new Array(width).fill(0);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const at = (y * width + x) * 4;
      if (!isPartOfBoard(data[at], data[at + 1], data[at + 2])) continue;
      inRow[y]++;
      inCol[x]++;
    }
  }
  const top = inRow.findIndex((count) => count > width / 2);
  const left = inCol.findIndex((count) => count > height / 2);
  if (top < 0 || left < 0) return null;
  const bottom = inRow.findLastIndex((count) => count > width / 2) + 1;
  const right = inCol.findLastIndex((count) => count > height / 2) + 1;
  return { left, top, right, bottom };
}

// The snake and the apples lie on the board, so their dots are board too.
const isPartOfBoard = (red, green, blue) =>
  isGrass(red, green, blue) || isSnake(red, green, blue) || isApple(red, green, blue);

// The side of a square: the usual length of a stretch of one green, along lines across the board.
function usualStretch({ width, data }, { left, top, right, bottom }) {
  const stretches = [];
  for (let y = top + 3; y < bottom; y += 7) {
    let shade = null;
    let start = left;
    for (let x = left; x < right; x++) {
      const at = (y * width + x) * 4;
      const now = shadeOf(data[at], data[at + 1], data[at + 2]);
      if (now === shade) continue;
      // A stretch next to the snake or an apple is cut short, so only whole ones count: green on both sides.
      const whole = shade && now && start > left;
      if (whole && x - start >= SHORTEST_STRETCH) stretches.push(x - start);
      // After something that is not grass, the next stretch may start part of the way through a square.
      start = shade === null ? left : x;
      shade = now;
    }
  }
  return middleOf(stretches);
}

function shadeOf(red, green, blue) {
  if (!isGrass(red, green, blue)) return null;
  return green >= LIGHT_GRASS ? 'light' : 'dark';
}

function middleOf(numbers) {
  if (numbers.length === 0) return null;
  return numbers.sort((a, b) => a - b)[Math.floor(numbers.length / 2)];
}

// Reads one picture of the game. Returns:
//   eyes    the middle of the snake's two eyes, in squares and parts of a square,
//           or null when they are shut or hidden
//   snake   every square the snake is drawn on
//   apples  every square with an apple on it
export function readPicture({ width, data }, board) {
  const { left, top, square, cols, rows } = board;
  const blueDots = new Array(cols * rows).fill(0);
  const redDots = new Array(cols * rows).fill(0);
  let whiteDots = 0;
  let whiteX = 0;
  let whiteY = 0;

  for (let y = 0; y < Math.floor(rows * square); y += DOTS_APART) {
    const row = Math.floor(y / square);
    for (let x = 0; x < Math.floor(cols * square); x += DOTS_APART) {
      const at = ((top + y) * width + left + x) * 4;
      const red = data[at];
      const green = data[at + 1];
      const blue = data[at + 2];
      if (isGrass(red, green, blue)) continue;
      const index = row * cols + Math.floor(x / square);
      if (isSnake(red, green, blue)) blueDots[index]++;
      else if (isApple(red, green, blue)) redDots[index]++;
      else if (isWhite(red, green, blue)) {
        whiteDots++;
        whiteX += x;
        whiteY += y;
      }
    }
  }

  const dotsInSquare = (square / DOTS_APART) ** 2;
  const squaresWith = (dots, share) =>
    dots.flatMap((count, index) =>
      count >= share * dotsInSquare ? [{ x: index % cols, y: Math.floor(index / cols) }] : []
    );
  const eyesOpen = whiteDots >= EYES_SHARE * dotsInSquare;
  return {
    eyes: eyesOpen ? { x: whiteX / whiteDots / square, y: whiteY / whiteDots / square } : null,
    snake: squaresWith(blueDots, SNAKE_SHARE),
    apples: squaresWith(redDots, APPLE_SHARE),
  };
}
