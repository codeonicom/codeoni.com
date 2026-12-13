// The filter buttons on the projects page. Each button shows how many
// projects it matches, and a click hides the cards in other categories.
import { all } from './dom.js';

export function startProjectFilters() {
  const cards = all('#project-grid [data-cat]');
  const buttons = all('[data-filter]');

  for (const button of buttons) {
    const category = button.dataset.filter;
    const matches = (card) => category === 'all' || card.dataset.cat === category;

    button.querySelector('span').textContent = cards.filter(matches).length;
    button.addEventListener('click', () => {
      for (const other of buttons) other.setAttribute('aria-pressed', String(other === button));
      for (const card of cards) card.hidden = !matches(card);
    });
  }
}
