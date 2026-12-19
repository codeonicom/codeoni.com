// The small still game boards on the home tiles, the project card and the
// playground tiles. A board is written in the HTML as a pattern, one character
// per square: "." is an empty square, and a letter is the class of the piece
// on it ("a" and "b" for discs, "x" and "y" for claimed boxes).
//
//   <div class="mini-board" data-cols="4" data-pat="xx.yx..y...y...."></div>
import { all } from './dom.js';

const SECONDS_BETWEEN_PIECES = 0.22;

export function drawMiniBoards() {
  for (const board of all('.mini-board[data-pat]')) {
    if (board.children.length) continue; // already drawn
    board.style.setProperty('--cols', board.dataset.cols);

    let piecesSoFar = 0;
    for (const character of board.dataset.pat) {
      const square = document.createElement('i');
      if (character !== '.') {
        square.className = character;
        // Each piece appears a little after the one before it.
        square.style.animationDelay = piecesSoFar * SECONDS_BETWEEN_PIECES + 's';
        piecesSoFar++;
      }
      board.appendChild(square);
    }
  }
}
