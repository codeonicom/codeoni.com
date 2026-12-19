// The small demo in "Writing a game down exactly once": a game is saved, the
// reply is lost, and the room tries again. If every save is a new row the win
// is counted twice; with an id and "unless it is already there" it is not.
import { all } from './dom.js';
import { element } from './page-data.js';

const STEP = 900; // milliseconds between lines

/* What happens, line by line. Returns the lines and how many rows the database ends up with. */
export function playLostReply(insertIsSafe) {
  const game = insertIsSafe ? 'game 7f3a:1' : 'the game';
  return {
    lines: [
      ['room', 'You won. Saving ' + game + '…'],
      ['database', 'Saved. Replying…'],
      ['lost', 'The reply is lost on the way back.'],
      ['room', 'No answer, so it must have failed. Saving ' + game + ' again…'],
      ['database', insertIsSafe ? 'I have that one already. Nothing to do.' : 'Saved. Replying…'],
      ['room', 'It answered. Done.'],
    ],
    rows: insertIsSafe ? 1 : 2,
  };
}

function drawDemo(box) {
  const log = element('ol', 'demo-log');
  log.setAttribute('aria-live', 'polite');
  const result = element('p', 'demo-result');
  let run = 0;

  async function play(insertIsSafe) {
    const thisRun = ++run; // pressing again starts over
    const { lines, rows } = playLostReply(insertIsSafe);
    const pause = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : STEP;
    log.replaceChildren();
    result.textContent = '';
    for (const [who, text] of lines) {
      const line = element('li', who);
      line.append(element('span', 'mono', who === 'lost' ? '✕' : who), ' ' + text);
      log.append(line);
      await new Promise((resolve) => setTimeout(resolve, pause));
      if (thisRun !== run) return;
    }
    result.textContent =
      'Wins in your history: ' + rows + (rows === 1 ? '. Right.' : '. You only won once.');
  }

  const buttons = element('div', 'row');
  for (const [label, insertIsSafe] of [
    ['A new row every time', false],
    ['An id, and OR IGNORE', true],
  ]) {
    const button = element('button', 'chip', label);
    button.type = 'button';
    button.addEventListener('click', () => {
      for (const other of buttons.children)
        other.setAttribute('aria-pressed', String(other === button));
      play(insertIsSafe);
    });
    buttons.append(button);
  }
  box.append(element('p', 'mono eyebrow', 'Try it: lose the reply'), buttons, log, result);
}

export function startLostReplyDemo() {
  for (const box of all('[data-demo="lost-reply"]')) {
    if (box.dataset.drawn) continue;
    box.dataset.drawn = 'yes';
    drawDemo(box);
  }
}
