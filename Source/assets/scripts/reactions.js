// The reaction buttons beside each blog post, and the short tally of
// reactions shown beside a post's date.
//
// A post asks for the buttons with an empty tag naming its address:
//
//   <div class="reactions" data-reactions="/blog/hello-i-am-pasan"></div>
//
// and any tag asks for the tally the same way:
//
//   <span class="reacted" data-reacted="/blog/hello-i-am-pasan"></span>   ->   👍 2  ❤️ 1
//
// The totals arrive just after the page, along with the other counts (see
// page-state.js), and so does this visitor's own choice for each post. A click
// sends the reaction to the server with a POST request to /api/reactions. The
// server (worker/reactions.js) saves it and replies with the new totals.
//
// The first reaction makes the visitor a guest: the server's reply sets a
// cookie, which the browser then sends back by itself with every request.
// This script never sees it.
import { all } from './dom.js';
import { pageState } from './page-state.js';
import { countFor, setCount } from './counts.js';
import { REACTIONS, reactionCountName } from './reaction-kinds.js';

const myReactions = pageState.reactions; // by post address: the kind this visitor chose

function createElement(tagName, className, text) {
  const element = document.createElement(tagName);
  if (className) element.className = className;
  if (text) element.textContent = text;
  return element;
}

/*
 * One button: the symbol, the reaction's name and how many people chose it.
 * On a touch screen the name is written on the button; with a pointer it pops
 * up as a tooltip instead (both drawn by post.css). Screen readers announce it.
 */
function reactionButton(post, reaction, onProblem) {
  const button = createElement('button', 'chip');
  button.type = 'button';
  button.dataset.kind = reaction.kind;
  button.dataset.tip = reaction.label;

  const symbol = createElement('span', '', reaction.symbol);
  symbol.setAttribute('aria-hidden', 'true');
  button.append(
    symbol,
    createElement('span', 'reaction-name', reaction.label),
    createElement('span', 'tally')
  );

  button.addEventListener('click', () => sendReaction(post, reaction.kind, onProblem));
  return button;
}

/* The buttons for one post, not yet filled in. */
function buildReactions(container) {
  const post = container.dataset.reactions;
  const buttons = createElement('div', 'row');
  buttons.setAttribute('role', 'group');
  buttons.setAttribute('aria-label', 'Your reaction to this post');
  const onProblem = (message) => drawReactions(container, message);
  for (const reaction of REACTIONS) buttons.append(reactionButton(post, reaction, onProblem));

  const status = createElement('p', 'problem');
  status.setAttribute('role', 'status');

  container.replaceChildren(
    createElement('p', 'mono eyebrow', 'What did you think?'),
    buttons,
    status
  );
}

/*
 * Shows the totals and choice held right now. The buttons are built once and
 * then updated, so the one just pressed keeps the keyboard.
 */
function drawReactions(container, problem) {
  const post = container.dataset.reactions;
  if (!container.querySelector('button')) buildReactions(container);
  for (const button of container.querySelectorAll('button')) {
    const { kind, tip } = button.dataset;
    const total = countFor(reactionCountName(post, kind));
    button.setAttribute('aria-pressed', String(myReactions[post] === kind));
    button.setAttribute('aria-label', tip + (total ? ', ' + total.toLocaleString('en') : ''));
    button.querySelector('.tally').textContent = total ? total.toLocaleString('en') : '';
  }
  container.querySelector('.problem').textContent = problem;
}

/*
 * The short tally for one post: each reaction someone has chosen with how many
 * chose it, such as "👍 2  ❤️ 1". Nothing is shown until there is a reaction.
 */
function showTally(post) {
  const chosen = REACTIONS.map((reaction) => ({
    ...reaction,
    total: countFor(reactionCountName(post, reaction.kind)),
  })).filter((reaction) => reaction.total);
  for (const tag of all('[data-reacted="' + post + '"]')) {
    tag.textContent = chosen
      .map((reaction) => reaction.symbol + ' ' + reaction.total.toLocaleString('en'))
      .join('  ');
    // Screen readers get the names the symbols stand for.
    if (chosen.length) {
      tag.setAttribute('role', 'img');
      tag.setAttribute(
        'aria-label',
        'Reactions: ' +
          chosen
            .map((reaction) => reaction.total.toLocaleString('en') + ' ' + reaction.label)
            .join(', ')
      );
    } else {
      tag.removeAttribute('role');
      tag.removeAttribute('aria-label');
    }
  }
}

function drawReactionsFor(post) {
  for (const container of all('[data-reactions="' + post + '"]')) drawReactions(container, '');
  showTally(post);
}

/* Sends the reaction, then redraws with what the server says is now true. */
function sendReaction(post, kind, onProblem) {
  fetch('/api/reactions', { method: 'POST', body: JSON.stringify({ post, kind }) })
    .then((response) => (response.ok ? response.json() : Promise.reject()))
    .then((reply) => {
      for (const reaction of REACTIONS)
        setCount(reactionCountName(post, reaction.kind), reply.totals[reaction.kind] || 0);
      if (reply.mine) myReactions[post] = reply.mine;
      else delete myReactions[post];
      drawReactionsFor(post);
    })
    .catch(() => onProblem('Your reaction could not be saved. Please try again later.'));
}

/* Draws the buttons and tallies on the page now showing. Called when a page is drawn, and again when the totals arrive. */
export function drawAllReactions() {
  for (const container of all('[data-reactions]')) drawReactions(container, '');
  for (const post of new Set(all('[data-reacted]').map((tag) => tag.dataset.reacted)))
    showTally(post);
}
