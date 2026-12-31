import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { LAB_ITEMS } from '../Source/assets/lab/lab-items.js';
import { pieceOfCode } from '../Source/assets/scripts/lab-code.js';

const FILE = `
class Thing {
  // Says hello.
  // Twice.
  hello(name) {
    if (name) {
      return 'hello ' + name;
    }
    return 'hello';
  }

  other() {}
}
`;

test('a piece is cut out with its comment, and moved to the left edge', () => {
  assert.equal(
    pieceOfCode(FILE, 'hello'),
    [
      '// Says hello.',
      '// Twice.',
      'hello(name) {',
      '  if (name) {',
      "    return 'hello ' + name;",
      '  }',
      "  return 'hello';",
      '}',
    ].join('\n')
  );
});

test('a name the file does not have gives nothing', () => {
  assert.equal(pieceOfCode(FILE, 'goodbye'), '');
});

test('every piece a Lab item shows is in its file, and is short enough to read', () => {
  for (const item of LAB_ITEMS) {
    const address = new URL(
      `../Source/assets/lab/${item.folder}/${item.solution.file}`,
      import.meta.url
    );
    const text = readFileSync(address, 'utf8');
    for (const name of item.solution.shows) {
      const piece = pieceOfCode(text, name);
      assert.ok(piece.includes(name + '('), `${item.folder}: ${name} was not found`);
      assert.ok(piece.split('\n').length <= 60, `${item.folder}: ${name} is too long to show`);
    }
  }
});
