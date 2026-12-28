// Sharing how a finished game against Oni went: to the phone's share sheet, to
// the clipboard where there is none, or written out to be copied by hand.
import { byId } from './dom.js';

const COPIED_SHOWN_TIME = 1800; // milliseconds the share button says "Copied"

/*
 * Returns 'shared', 'copied', 'closed' (the visitor shut the sheet) or
 * 'refused' (the browser would do neither).
 */
async function send(text, address) {
  try {
    if (navigator.share) {
      await navigator.share({ text, url: address });
      return 'shared';
    }
    await navigator.clipboard.writeText(text + ' ' + address);
    return 'copied';
  } catch (error) {
    return error && error.name === 'AbortError' ? 'closed' : 'refused';
  }
}

/* "outcome" is 'won', 'lost' or 'drawn', from the visitor's side. */
export async function shareResult(outcome, gameName) {
  const how = { won: 'I beat Oni at ', lost: 'Oni beat me at ', drawn: 'I drew with Oni at ' };
  const text = how[outcome] + gameName + '. Can you beat her?';
  const address = location.origin + location.pathname;
  const button = byId('share-result');
  const sent = await send(text, address);
  if (!button.isConnected) return; // the page was left while the share sheet was open
  if (sent === 'refused') {
    byId('status').textContent = 'Copying is not allowed here. Select the text below to copy it.';
    byId('share-text').textContent = text + ' ' + address;
    byId('share-text').hidden = false;
  }
  if (sent !== 'copied') return;
  button.textContent = 'Copied';
  setTimeout(() => {
    button.textContent = 'Share the result';
  }, COPIED_SHOWN_TIME);
}
