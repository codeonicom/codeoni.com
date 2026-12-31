// What the Lab holds, in the order it was added: the first item here is the
// oldest. Each item's code is in the folder beside this file named by `folder`,
// and its page is at /lab/ followed by that name (see site-pages.js).
//
//   kind      what sort of thing it is, shown above its name
//   added     the day it was added, as year-month-day
//   solution  the heart of the answer, shown under the item: { file, says, shows }, where `file`
//             is in its folder, `says` is a line of words, and `shows` names the functions
//             in that file to show. Only those are shown: the whole file is too long to read
//             on the page, and `repos` says where it is
//   also      other things to go and see: { name, about, address }
//   posts     blog posts about it: { title, address }
//   repos     where its code can be read: { name, address }
//
// An item's folder has an item.js whose mount(holder) puts the item on the
// page and returns a function that takes it away again.

export const LAB_ITEMS = [
  {
    folder: 'cat-and-crumbs',
    name: 'Cat and Crumbs',
    kind: 'Puzzle',
    summary:
      'A mouse has to reach the cheese. A cat takes three lives, a crumb gives one, and no square may be walked twice. The advanced level adds walls. What is the fewest lives she can start with?',
    added: '2026-12-29',
    solution: {
      file: 'solver.js',
      says: 'The search starts at the cheese with one life and spreads outwards one ring at a time. It stops when a ring reaches the mouse.',
      shows: ['solve', 'livesLostArrivingAt'],
    },
    posts: [
      {
        title: 'Start at the cheese',
        address: '/blog/start-at-the-cheese',
      },
    ],
    repos: [
      {
        name: 'codeoni.com',
        address:
          'https://github.com/codeonicom/codeoni.com/tree/main/Source/assets/lab/cat-and-crumbs',
      },
    ],
  },
  {
    folder: 'snake',
    name: 'Snake, and the tail',
    kind: 'Game',
    summary:
      'A bot plays Snake with one rule on top of the obvious plan: never eat an apple unless its head could still reach its tail afterwards. Watch it think, or take the keys and try to beat it.',
    added: '2026-12-31',
    solution: {
      file: 'planner.js',
      says: 'The brain is one rule on top of the obvious plan. It takes the shortest way to the apple, but only when the head could still reach the tail after eating.',
      shows: ['think', 'canReachTail', 'movesToTail'],
    },
    also: [
      {
        name: 'The JavaScript bot',
        about:
          'runs inside the page of the real game on Google. It reads the picture the game draws and presses the arrow keys.',
        address: 'https://github.com/codeonicom/codeoni.com/tree/main/snake-bot/browser',
      },
      {
        name: 'The Python bot',
        about: 'watches the screen with OpenCV and presses real keys, in any browser, on a Mac.',
        address: 'https://github.com/codeonicom/codeoni.com/tree/main/snake-bot/snakebot',
      },
    ],
    posts: [
      {
        title: 'A bot that plays Snake by watching',
        address: '/blog/a-bot-that-plays-snake-by-watching',
      },
      {
        title: 'How to use CodeOni Snake Bot',
        address: '/blog/how-to-use-codeoni-snake-bot',
      },
    ],
    repos: [
      {
        name: 'codeoni.com',
        address: 'https://github.com/codeonicom/codeoni.com/tree/main/Source/assets/lab/snake',
      },
      {
        name: 'CodeOni Snake Bot',
        address: 'https://github.com/codeonicom/codeoni.com/tree/main/snake-bot',
      },
    ],
  },
];

/* The address of an item's page in the Lab. */
export function labAddress(item) {
  return '/lab/' + item.folder;
}

/* The item to show: the one named, or the newest when none is. */
export function labItemNamed(folder) {
  return LAB_ITEMS.find((item) => item.folder === folder) || LAB_ITEMS[LAB_ITEMS.length - 1];
}
