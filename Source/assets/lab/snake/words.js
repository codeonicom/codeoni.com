// What the page says about a game: one line on each of the bot's moves, and
// how a game ended.
const countOf = (count, one) => count + ' ' + one + (count === 1 ? '' : 's');

/*
 * Why the bot made its move. `thought` is what the planner's think() returned,
 * and `ate` says whether the move ended on the apple.
 */
export function reasonFor({ move, choice, way }, ate) {
  if (!move) return 'No move left: every square round the head is taken.';
  if (choice === 'eat')
    return (
      'Going for the apple: ' +
      countOf(way.length, 'move') +
      ', and the tail is still in reach after.'
    );
  if (choice === 'room') return 'No safe move: taking the most room.';
  if (ate) return 'Following the tail led over the apple, so the snake is longer than planned for.';
  if (way) return 'Not yet: eating now would cut me off from my tail. Following it round.';
  return 'No way to the apple yet. Following my tail until one opens.';
}

/* How the bot's game ended. */
function botEnding({ ending, eaten, moves }) {
  const apples = countOf(eaten, 'apple');
  if (ending === 'full')
    return 'The board is full. The bot won, with ' + apples + ' in ' + countOf(moves, 'move') + '.';
  if (ending === 'circling')
    return (
      'The bot is following its tail in circles and would never stop, so the game ends at ' +
      apples +
      '.'
    );
  return 'The bot is boxed in after ' + apples + ': every square round its head is taken.';
}

/* How the visitor's game ended, and how it compares with the bot's best on the same size of board. */
function yourEnding({ ending, eaten }, botBest) {
  const apples = countOf(eaten, 'apple');
  const howItEnded = {
    full: 'The board is full. You won, with ' + apples + '.',
    wall: 'You ran into the wall after ' + apples + '.',
    self: 'You ran into yourself after ' + apples + '.',
  }[ending];
  if (!botBest) return howItEnded + ' Let the bot play this size to have a score to beat.';
  if (eaten > botBest)
    return howItEnded + ' That beats the bot, whose best here is ' + botBest + '.';
  if (eaten === botBest) return howItEnded + " That equals the bot's best here.";
  return howItEnded + " The bot's best here is " + botBest + '.';
}

export function endingFor(game, driver, botBest) {
  return driver === 'bot' ? botEnding(game) : yourEnding(game, botBest);
}
