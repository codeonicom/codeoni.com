// The colour section of the specification, on the codeoni.com project page.
// It reads the colours the page is using right now, draws a swatch for each,
// and measures how readable each text and background pair is. It redraws when
// the theme or accent changes.
import { root, byId } from './dom.js';

const COLOURS = [
  { variable: '--bg', name: 'Background', usedFor: 'Page' },
  { variable: '--surface', name: 'Surface', usedFor: 'Panels' },
  { variable: '--surface-2', name: 'Surface 2', usedFor: 'Wells, board squares' },
  { variable: '--line', name: 'Line', usedFor: 'Hairlines' },
  { variable: '--text', name: 'Text', usedFor: 'Headings, panel borders' },
  { variable: '--prose', name: 'Reading text', usedFor: 'Long passages' },
  { variable: '--edge', name: 'Edge', usedFor: 'Tags, text boxes, rules' },
  { variable: '--muted', name: 'Muted', usedFor: 'Secondary words' },
  { variable: '--accent', name: 'Accent', usedFor: 'Fills, offsets' },
  { variable: '--accent-text', name: 'Accent as text', usedFor: 'Labels, small links' },
  { variable: '--on-accent', name: 'Text on accent', usedFor: 'Words on accent fills' },
  { variable: '--code-quote', name: 'Code quote', usedFor: 'Text in quotes, in code' },
  { variable: '--disc-b', name: 'Second disc', usedFor: "The second player's pieces" },
];

const TEXT_ON_BACKGROUND_PAIRS = [
  { text: '--text', background: '--bg', name: 'Text on background' },
  { text: '--prose', background: '--bg', name: 'Reading text on background' },
  { text: '--muted', background: '--bg', name: 'Muted on background' },
  { text: '--text', background: '--surface', name: 'Text on surface' },
  { text: '--accent-text', background: '--bg', name: 'Accent text on background' },
  { text: '--accent-text', background: '--surface', name: 'Accent text on surface' },
  { text: '--on-accent', background: '--accent', name: 'Ink on accent button' },
  { text: '--accent', background: '#FFFFFF', name: 'Raw accent on white (do not use for text)' },
];

// The contrast that accessibility guidelines ask for in normal-size text.
const READABLE_CONTRAST = 4.5;

/* The hex value of a colour: either a hex code as given, or a CSS variable looked up on the page. */
function hexOf(colour) {
  if (colour.charAt(0) === '#') return colour;
  return getComputedStyle(root).getPropertyValue(colour).trim();
}

/* How bright a colour looks to the eye, from 0 (black) to 1 (white). */
function brightness(hex) {
  const number = parseInt(hex.slice(1), 16);
  const [red, green, blue] = [(number >> 16) & 255, (number >> 8) & 255, number & 255].map(
    (channel) => {
      const share = channel / 255;
      return share <= 0.03928 ? share / 12.92 : Math.pow((share + 0.055) / 1.055, 2.4);
    }
  );
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

/* The contrast between two colours, from 1 (the same) to 21 (black on white). */
function contrast(hexA, hexB) {
  const a = brightness(hexA);
  const b = brightness(hexB);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

function swatchHtml(colour) {
  return (
    '<div class="sw"><i style="background:var(' +
    colour.variable +
    ')"></i><div><strong>' +
    colour.name +
    '</strong><code>' +
    hexOf(colour.variable).toUpperCase() +
    '</code><small>' +
    colour.usedFor +
    '</small></div></div>'
  );
}

function contrastRowHtml(pair) {
  const text = hexOf(pair.text);
  const background = hexOf(pair.background);
  const measured = contrast(text, background);
  const isReadable = measured >= READABLE_CONTRAST;
  return (
    '<tr><td>' +
    pair.name +
    '</td><td><span class="pair" style="color:' +
    text +
    ';background:' +
    background +
    '">Aa 123</span></td><td class="num">' +
    measured.toFixed(1) +
    ' : 1</td><td class="' +
    (isReadable ? 'ok-y' : 'ok-n') +
    '">' +
    (isReadable ? 'Pass' : 'Fail') +
    '</td></tr>'
  );
}

export function drawBrandColours() {
  byId('swatches').innerHTML = COLOURS.map(swatchHtml).join('');
  byId('contrast').innerHTML = TEXT_ON_BACKGROUND_PAIRS.map(contrastRowHtml).join('');
}

/* The current colours written as CSS, ready to paste into a stylesheet. */
function coloursAsCss() {
  const variables = COLOURS.map((colour) => colour.variable);
  const lines = variables.map(
    (variable) => '  ' + variable + ': ' + hexOf(variable).toUpperCase() + ';'
  );
  return ':root {\n' + lines.join('\n') + '\n}';
}

export function startCopyColoursButton() {
  const button = byId('copy-tokens');
  if (button.dataset.wired) return; // this page's button already works
  button.dataset.wired = 'yes';
  button.addEventListener('click', () => {
    const say = (message) => {
      byId('copy-status').textContent = message;
    };
    const copied = () =>
      say(
        'Copied the ' +
          root.getAttribute('data-theme') +
          ' theme tokens, ' +
          (root.getAttribute('data-scheme') || 'ember') +
          ' scheme.'
      );
    const blocked = () => say('Copy was blocked by the browser.');
    try {
      navigator.clipboard.writeText(coloursAsCss()).then(copied, blocked);
    } catch {
      blocked();
    }
  });
}
