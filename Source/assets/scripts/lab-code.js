// Picks one named piece out of a file of code, to show on a Lab page.
//
// A Lab item shows a piece or two of the code that runs it, not the whole
// file: the whole file is long, and a link to it serves the reader better.
// The piece is cut from the file itself when the page is opened, so what is
// read is still what runs.

/* The function or method called `name`, with the comment above it, or '' when the file has none. */
export function pieceOfCode(text, name) {
  const lines = text.split('\n');
  const opens = new RegExp('^(\\s*)(?:export )?(?:async )?(?:function )?' + name + '\\(');
  const first = lines.findIndex((line) => opens.test(line));
  if (first < 0) return '';
  const indent = lines[first].match(opens)[1];

  // The piece ends at the closing brace that stands where its first line starts.
  const last = lines.findIndex((line, place) => place > first && line === indent + '}');
  if (last < 0) return '';

  // The comment above belongs to it: the lines just before that are comment lines.
  let start = first;
  while (start > 0 && /^\s*(\/\/|\/\*|\*)/.test(lines[start - 1])) start--;

  return lines
    .slice(start, last + 1)
    .map((line) => line.slice(indent.length))
    .join('\n');
}
