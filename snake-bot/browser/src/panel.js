// The small panel in the corner of the page: Start, Stop, and what the bot sees.
//
// It is built piece by piece, not from a string of HTML, because Google's
// pages may refuse HTML that a script writes.

const PANEL_STYLE = {
  position: 'fixed',
  top: '12px',
  right: '12px',
  zIndex: '2147483647',
  width: '190px',
  padding: '12px',
  borderRadius: '10px',
  background: '#1f2a1a',
  color: '#ffffff',
  font: '14px/1.4 system-ui, sans-serif',
  textAlign: 'left',
  boxShadow: '0 4px 16px rgba(0, 0, 0, 0.35)',
};
const BUTTON_STYLE = {
  width: '100%',
  margin: '8px 0',
  padding: '8px',
  border: '0',
  borderRadius: '6px',
  cursor: 'pointer',
  background: '#aad751',
  color: '#1f2a1a',
  font: 'bold 14px system-ui, sans-serif',
};
const ROW_STYLE = { display: 'flex', justifyContent: 'space-between' };

export class Panel {
  constructor({ onStart, onStop }) {
    this.running = false;
    this.box = make('div', PANEL_STYLE);
    this.box.id = 'snake-bot-panel';
    this.box.append(make('strong', {}, 'CodeOni Snake Bot'));

    this.button = make('button', BUTTON_STYLE, 'Start');
    this.button.addEventListener('click', () => {
      this.button.blur(); // or the space bar would press it again during the game
      if (this.running) onStop();
      else onStart();
    });
    this.box.append(this.button);

    this.board = this.addRow('Board');
    this.speed = this.addRow('Speed');
    this.eaten = this.addRow('Apples eaten');
    this.status = make(
      'div',
      { marginTop: '8px' },
      'Choose your settings in the game, then press Start.'
    );
    this.status.setAttribute('role', 'status');
    this.box.append(this.status);
    document.body.append(this.box);
  }

  addRow(name) {
    const row = make('div', ROW_STYLE);
    const value = make('span', {}, '–');
    row.append(make('span', { opacity: '0.75' }, name), value);
    this.box.append(row);
    return value;
  }

  // Shows whatever parts of the news there are, and leaves the rest of the panel as it was.
  show({ status, board, moveTime, eaten }, running) {
    this.running = running;
    this.button.textContent = running ? 'Stop' : 'Start';
    if (status !== undefined) this.status.textContent = status;
    if (board) this.board.textContent = `${board.cols} by ${board.rows}`;
    if (moveTime !== undefined)
      this.speed.textContent = moveTime ? `${(1000 / moveTime).toFixed(1)} squares a second` : '–';
    if (eaten !== undefined) this.eaten.textContent = String(eaten);
  }

  remove() {
    this.box.remove();
  }
}

function make(tag, style, words = '') {
  const element = document.createElement(tag);
  Object.assign(element.style, style);
  element.textContent = words;
  return element;
}
