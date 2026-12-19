// The code blocks in posts: a copy button, the name of the file the code is
// from when the block has data-file, and a little colour for comments, text in
// quotes and keywords. It is a light touch, not a real reader of any language.
import { all } from './dom.js';
import { element } from './page-data.js';

const PARTS =
  /(?<comment>(?<![^\s])\/\/[^\n]*)|(?<quote>'[^'\n]*'|"[^"\n]*"|`[^`]*`)|(?<keyword>\b(?:const|let|await|async|return|if|else|new|typeof|throw|try|catch|finally|export|function|SELECT|INSERT|OR|IGNORE|INTO|VALUES|UPDATE|SET|DELETE|FROM|WHERE|AND|CASE|WHEN|THEN|ELSE|END|EXISTS|ON|CONFLICT|DO|NULL)\b)/g;

/* The code as pieces: [kind, text], where kind is '' for anything ordinary. Joined together they are the code again. */
export function codePieces(code) {
  const pieces = [];
  let done = 0;
  for (const match of code.matchAll(PARTS)) {
    if (match.index > done) pieces.push(['', code.slice(done, match.index)]);
    pieces.push([
      Object.keys(match.groups).find((kind) => match.groups[kind] !== undefined),
      match[0],
    ]);
    done = match.index + match[0].length;
  }
  if (done < code.length) pieces.push(['', code.slice(done)]);
  return pieces;
}

function copyButton(text) {
  const button = element('button', 'code-copy mono', 'Copy');
  button.type = 'button';
  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(text);
      button.textContent = 'Copied';
    } catch {
      button.textContent = 'Not allowed';
    }
    setTimeout(() => {
      button.textContent = 'Copy';
    }, 1800);
  });
  return button;
}

export function startCodeBlocks() {
  for (const block of all('.article-body pre')) {
    if (block.closest('figure.code')) continue; // already done
    const code = block.querySelector('code');
    const text = code.textContent;
    code.replaceChildren(
      ...codePieces(text).map(([kind, piece]) =>
        kind ? element('span', 'code-' + kind, piece) : piece
      )
    );

    const frame = element('figure', 'code');
    const bar = element('figcaption');
    bar.append(element('span', 'mono', block.dataset.file || ''), copyButton(text));
    block.replaceWith(frame);
    frame.append(bar, block);
  }
}
