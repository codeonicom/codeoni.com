// The bot: it looks at every picture the game draws, and after each of the
// game's moves it chooses the next one and presses its key.

import { Follower } from './follower.js';
import { findGame, findPlayButton, pressKey, takePicture } from './page.js';
import { Planner, isSame } from './planner.js';
import { findBoard, readPicture } from './vision.js';

// The planner treats each square of the snake as taken for this many moves longer than it should be.
const SPARE_MOVES = 1;
// After Play is pressed the card slides away. The first key is pressed once it has gone, in thousandths of a second.
const CARD_SLIDES_AWAY = 900;
// The game is over when the snake has not moved for this long, in thousandths of a second.
const STOPPED_MOVING = 1000;
// How many of the last moves are kept, to study a lost game.
const MOVES_KEPT = 60;

export class Bot {
  // `tell` is called with { status, board, moveTime, eaten } whenever there is news for the panel.
  constructor(tell) {
    this.tell = tell;
    this.running = false;
    this.lastMoves = [];
  }

  start() {
    if (this.running) return;
    const game = findGame();
    if (!game) {
      this.tell({
        status:
          'I cannot see the game. Open Google Snake. If it is open, choose Settings, then Reset, for the usual colours.',
      });
      return;
    }
    this.canvas = game.canvas;
    this.board = game.board;
    this.measuredWidth = null; // the game may draw another size of board once Play is pressed, so measure again then
    this.follower = null;
    this.eaten = 0;
    this.movesWithoutApple = 0;
    this.lastMoves = [];
    this.running = true;
    this.readyAt = performance.now();

    const playButton = findPlayButton();
    if (playButton) {
      playButton.click();
      this.readyAt += CARD_SLIDES_AWAY;
    }
    this.tell({ status: 'Starting.', board: this.board, moveTime: null, eaten: 0 });
    this.lookAgain();
  }

  stop(status = 'Stopped. The keyboard is yours.') {
    if (!this.running) return;
    this.running = false;
    this.tell({ status });
  }

  // The browser calls this back just before it next draws, so no picture is missed.
  lookAgain() {
    requestAnimationFrame(() => {
      if (!this.running) return;
      this.look(performance.now());
      this.lookAgain();
    });
  }

  look(now) {
    if (now < this.readyAt) return;
    const picture = takePicture(this.canvas);
    if (!picture || !this.isBoardMeasured(picture)) return;
    const seen = readPicture(picture, this.board);
    if (this.follower) this.followTheSnake(seen, now);
    else if (seen.eyes) this.makeTheFirstMove(seen, now);
  }

  // Resizing the window makes the game change the size of its canvas, so the board is measured again.
  isBoardMeasured(picture) {
    if (this.measuredWidth === picture.width && this.measuredHeight === picture.height) return true;
    const board = findBoard(picture);
    if (!board) return false; // the game has not drawn it again yet
    this.board = board;
    this.measuredWidth = picture.width;
    this.measuredHeight = picture.height;
    return true;
  }

  // The snake waits at rest until the first key, and then moves at once.
  makeTheFirstMove(seen, now) {
    this.planner = new Planner(this.board.cols, this.board.rows, SPARE_MOVES);
    this.follower = new Follower(seen.eyes, seen.snake);
    this.turn = this.follower.heading;
    this.chooseTheNextMove(seen.apples, true);
    this.follower.move(this.turn, this.apples, now);
    this.chooseTheNextMove(seen.apples);
    this.tell({ status: 'Playing. Press Escape to stop.' });
  }

  followTheSnake(seen, now) {
    const { follower } = this;
    const moved = follower.directionMoved(seen.eyes, this.turn, now);
    if (!moved) {
      if (now - follower.movesSeenAt.at(-1) > STOPPED_MOVING)
        this.stop(`Game over, or I lost track of the snake. Apples eaten: ${this.eaten}.`);
      return;
    }
    const missedTheTurn = moved !== this.turn;
    this.movesWithoutApple++;
    // An apple stops being drawn as the head reaches it, so the apples of the move before are the ones that count.
    if (follower.move(moved, this.apples, now)) {
      this.eaten++;
      this.movesWithoutApple = 0;
    }
    // A meal the bot did not see still shows in the length of the drawn snake.
    this.eaten += follower.measure(seen.snake);
    // A key that came too late is still waiting in the game, and will be used for the next move.
    if (!missedTheTurn) this.chooseTheNextMove(seen.apples);
    this.keepForStudy(seen, now, missedTheTurn);
    this.tell({ moveTime: follower.moveTime, eaten: this.eaten });
  }

  chooseTheNextMove(apples, pressAnyway = false) {
    const { snake, heading } = this.follower;
    // An apple stays drawn for a moment after the game has counted it. The snake is on it then, so it is left out.
    this.apples = apples.filter((apple) => !this.isOnSnake(apple));
    this.turn = this.planner.nextMove(snake, this.apples, this.movesWithoutApple) ?? heading;
    if (pressAnyway || this.turn !== heading) pressKey(this.turn);
  }

  isOnSnake(square) {
    return this.follower.snake.some((taken) => isSame(taken, square));
  }

  keepForStudy(seen, now, missedTheTurn) {
    this.lastMoves.push({
      now,
      seen,
      snake: this.follower.snake,
      turn: this.turn,
      missedTheTurn,
      eaten: this.eaten,
    });
    if (this.lastMoves.length > MOVES_KEPT) this.lastMoves.shift();
  }
}
