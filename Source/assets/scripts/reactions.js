// The reaction buttons at the end of each blog post.
//
// A post asks for them with an empty tag naming its address:
//
//   <div class="reactions" data-reactions="/blog/hello-i-am-pasan"></div>
//
// The totals arrive with the page, along with the other counts (see
// counts.js), and so does this visitor's own choice for each post. A click
// sends the reaction to the server with a POST request to /api/reactions. The
// server (worker/reactions.js) saves it and replies with the new totals.
//
// The first reaction makes the visitor a guest: the server's reply sets a
// cookie, which the browser then sends back by itself with every request.
// This script never sees it.
import { root, all } from './dom.js';
import { countFor, setCount } from './counts.js';
import { REACTIONS, reactionCountName } from './reaction-kinds.js';

const myReactions = readMyReactionsSentWithPage(); // by post address: the kind this visitor chose

function readMyReactionsSentWithPage() {
  try {
    return JSON.parse(root.dataset.myReactions || '{}');
  } catch {
    return {};
  }
}

function createElement(tagName, className, text) {
  const element = document.createElement(tagName);
  if (className) element.className = className;
  if (text) element.textContent = text;
  return element;
}

/*
 * One button: the symbol and how many people chose it. The label is not
 * written on the button. It pops up as a tooltip (drawn by blog.css from
 * data-tip) and is the name screen readers announce.
 */
function reactionButton(post, reaction, onProblem) {
  const total = countFor(reactionCountName(post, reaction.kind));
  const button = createElement('button', 'chip');
  button.type = 'button';
  button.setAttribute('aria-pressed', String(myReactions[post] === reaction.kind));
  button.setAttribute('aria-label', reaction.label + (total ? ', ' + total.toLocaleString('en') : ''));
  button.dataset.tip = reaction.label;

  const symbol = createElement('span', '', reaction.symbol);
  symbol.setAttribute('aria-hidden', 'true');
  button.append(symbol, createElement('span', 'tally', total ? total.toLocaleString('en') : ''));

  button.addEventListener('click', () => sendReaction(post, reaction.kind, onProblem));
  return button;
}

/* Draws the buttons for one post, from the totals and choice held right now. */
function drawReactions(container, problem) {
  const post = container.dataset.reactions;
  const buttons = createElement('div', 'row');
  buttons.setAttribute('role', 'group');
  buttons.setAttribute('aria-label', 'Your reaction to this post');
  const onProblem = (message) => drawReactions(container, message);
  for (const reaction of REACTIONS) buttons.append(reactionButton(post, reaction, onProblem));

  const status = createElement('p', 'problem', problem);
  status.setAttribute('role', 'status');

  container.replaceChildren(
    createElement('p', 'mono eyebrow', 'What did you think?'),
    buttons,
    status,
    createElement('small', '', 'Reacting saves one cookie so your choice is remembered. It is forgotten after 30 days without a visit.')
  );
}

function drawReactionsFor(post) {
  for (const container of all('[data-reactions="' + post + '"]')) drawReactions(container, '');
}

/* Sends the reaction, then redraws with what the server says is now true. */
function sendReaction(post, kind, onProblem) {
  fetch('/api/reactions', { method: 'POST', body: JSON.stringify({ post, kind }) })
    .then((response) => (response.ok ? response.json() : Promise.reject()))
    .then((reply) => {
      for (const reaction of REACTIONS) setCount(reactionCountName(post, reaction.kind), reply.totals[reaction.kind] || 0);
      if (reply.mine) myReactions[post] = reply.mine;
      else delete myReactions[post];
      drawReactionsFor(post);
    })
    .catch(() => onProblem('Your reaction could not be saved. Please try again later.'));
}

export function startReactions() {
  for (const container of all('[data-reactions]')) drawReactions(container, '');
}
