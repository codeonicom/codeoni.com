// Draws the picture a link preview shows for each blog post: a card with the
// post's title, in the site's colours and type. Run with:
//
//   npm run share-pictures          draws a card for every post that has none
//   npm run share-pictures -- --all draws every card again, after a change to the design below
//
// The cards are saved as Source/assets/share/<the post's address>.jpg, and the
// server points link previews at them (see Source/worker/page-facts.js). A test
// fails when a post has no card, so a new post cannot go out without one.
//
// This is the one part of the site that is made by a tool rather than written
// by hand. It needs the development package @napi-rs/canvas, which draws
// without a browser on Windows, macOS and Linux.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createCanvas, GlobalFonts, Path2D } from '@napi-rs/canvas';
import {
  PAGES,
  SERIES,
  categoryName,
  sharePicturePath,
} from '../Source/assets/scripts/site-pages.js';

const ASSETS = new URL('../Source/assets/', import.meta.url);
const WIDTH = 1200; // the size link previews expect
const HEIGHT = 630;

// The dark theme, from Source/assets/styles/theme.css.
const INK = '#14121e';
const SURFACE = '#211e2e';
const PAPER = '#f8f3ed';
const MUTED = '#c7bfcd';
const ACCENT = '#ff8b24';

const PANEL = { x: 54, y: 50, width: 1078, height: 512, corner: 22, offset: 14 };
const INSIDE = 54; // space between the panel's edge and what is in it
const TITLE_SIZES = [88, 78, 68, 60, 52]; // the largest that fits in three lines is used
const MOST_TITLE_LINES = 3;

// The symbol, as drawn in Source/index.html (128 units square).
const SYMBOL_INK = [
  'M32 46 Q12 24 36 7 Q27 28 48 35Z',
  'M96 46 Q116 24 92 7 Q101 28 80 35Z',
  'M106 48 C75 14 22 30 16 71 C10 98 35 117 64 116 C32 108 20 90 27 65 C36 39 72 31 106 48Z M112 55 C128 91 91 122 43 123 C85 110 109 92 112 55Z',
];
const SYMBOL_ACCENT = 'M49 60 L35 72 L49 84 M79 60 L93 72 L79 84 M72 53 L56 91';
// The brush stroke under things that matter (100 by 12 units).
const BRUSH = 'M1 8 C24 2 62 0 99 3 C66 4 32 7 3 11Z';

const DISPLAY = 'card-display';
const BODY = 'card-body';
const MONO = 'card-mono';

function loadFonts() {
  const font = (file) => fileURLToPath(new URL('fonts/' + file, ASSETS));
  GlobalFonts.registerFromPath(font('bricolage-grotesque.woff2'), DISPLAY);
  GlobalFonts.registerFromPath(font('instrument-sans.woff2'), BODY);
  GlobalFonts.registerFromPath(font('jetbrains-mono.woff2'), MONO);
}

/* The words of a title split into lines no wider than the space given. */
function linesThatFit(ctx, text, width) {
  const lines = [];
  let line = '';
  for (const word of text.split(' ')) {
    const longer = line ? line + ' ' + word : word;
    if (line && ctx.measureText(longer).width > width) {
      lines.push(line);
      line = word;
    } else {
      line = longer;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/* The small line above the title: the kind of post, then the series and part for a post in one. */
function labelFor(path, page) {
  const kind = categoryName(page) || 'Blog';
  for (const [name, paths] of Object.entries(SERIES)) {
    const index = paths.indexOf(path);
    if (index >= 0) return kind + ' / ' + name + ', part ' + (index + 1);
  }
  return kind;
}

/* "2026-12-17" as "17 Dec 2026". */
function dayText(posted) {
  return new Date(posted + 'T00:00:00Z').toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function drawPanel(ctx) {
  const { x, y, width, height, corner, offset } = PANEL;
  ctx.fillStyle = ACCENT;
  ctx.beginPath();
  ctx.roundRect(x + offset, y + offset, width, height, corner);
  ctx.fill();

  ctx.fillStyle = SURFACE;
  ctx.strokeStyle = PAPER;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, corner);
  ctx.fill();
  ctx.stroke();
}

function drawTitle(ctx, title, left, top, width) {
  let size;
  let lines;
  for (size of TITLE_SIZES) {
    ctx.font = '800 ' + size + 'px ' + DISPLAY;
    lines = linesThatFit(ctx, title, width);
    if (lines.length <= MOST_TITLE_LINES) break;
  }
  ctx.fillStyle = PAPER;
  ctx.textBaseline = 'alphabetic';
  ctx.letterSpacing = -size * 0.02 + 'px';
  const lineHeight = size * 1.04;
  lines.forEach((line, index) => ctx.fillText(line, left, top + size * 0.82 + index * lineHeight));
  ctx.letterSpacing = '0px';

  // The brush stroke, under the start of the last line.
  const strokeTop = top + lines.length * lineHeight + size * 0.02;
  ctx.save();
  ctx.translate(left, strokeTop);
  ctx.scale((size * 3.4) / 100, (size * 0.16) / 12);
  ctx.fillStyle = ACCENT;
  ctx.fill(new Path2D(BRUSH));
  ctx.restore();
}

/* The symbol and the wordmark, bottom left. */
function drawBrand(ctx, left, bottom) {
  const symbolSize = 62;
  ctx.save();
  ctx.translate(left, bottom - symbolSize);
  ctx.scale(symbolSize / 128, symbolSize / 128);
  ctx.fillStyle = PAPER;
  for (const part of SYMBOL_INK) ctx.fill(new Path2D(part));
  ctx.strokeStyle = ACCENT;
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke(new Path2D(SYMBOL_ACCENT));
  ctx.restore();

  ctx.textBaseline = 'alphabetic';
  let x = left + symbolSize + 16;
  const baseline = bottom - 17;
  for (const [text, colour, weight] of [
    ['code', PAPER, 700],
    ['oni', ACCENT, 700],
    ['.com', MUTED, 500],
  ]) {
    ctx.font = weight + ' 36px ' + DISPLAY;
    ctx.fillStyle = colour;
    ctx.fillText(text, x, baseline);
    x += ctx.measureText(text).width;
  }
}

/* The card for one post, as JPEG bytes. */
function drawCard(path, page) {
  const canvas = createCanvas(WIDTH, HEIGHT);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = INK;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  drawPanel(ctx);

  const left = PANEL.x + INSIDE;
  const right = PANEL.x + PANEL.width - INSIDE;
  const top = PANEL.y + INSIDE;
  const bottom = PANEL.y + PANEL.height - INSIDE + 8;

  ctx.font = '600 24px ' + MONO;
  ctx.fillStyle = ACCENT;
  ctx.letterSpacing = '2.2px';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(labelFor(path, page).toUpperCase(), left, top + 20);
  ctx.letterSpacing = '0px';

  drawTitle(ctx, page.title + '.', left, top + 62, right - left);
  drawBrand(ctx, left, bottom);

  ctx.font = '500 26px ' + BODY;
  ctx.fillStyle = MUTED;
  ctx.textAlign = 'right';
  ctx.fillText('Pasan Ratnayake  ·  ' + dayText(page.posted), right, bottom - 17);
  ctx.textAlign = 'left';

  return canvas.toBuffer('image/jpeg', 90);
}

const drawAll = process.argv.includes('--all');
loadFonts();
mkdirSync(new URL('share/', ASSETS), { recursive: true });

let drawn = 0;
for (const [path, page] of Object.entries(PAGES)) {
  if (!page.posted) continue;
  // "/assets/share/a-post.jpg" -> the file Source/assets/share/a-post.jpg
  const file = new URL(sharePicturePath(path).replace('/assets/', ''), ASSETS);
  if (!drawAll && existsSync(file)) continue;
  writeFileSync(file, drawCard(path, page));
  console.log('Drew ' + sharePicturePath(path));
  drawn++;
}
console.log(drawn ? 'Done: ' + drawn + ' drawn.' : 'Every post already has its card.');
