// What the Lab holds, in the order it was added: the first item here is the
// oldest. Each item's code is in the folder beside this file named by `folder`,
// and its page is at /lab/ followed by that name (see site-pages.js).
//
//   kind      what sort of thing it is, shown above its name
//   added     the day it was added, as year-month-day
//   solution  the file in its folder that holds the answer, shown under the item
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
      'A mouse has to reach the cheese. A cat takes three lives, a crumb gives one, and no square may be walked twice. What is the fewest lives she can start with?',
    added: '2026-12-29',
    solution: 'solver.js',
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
];

/* The address of an item's page in the Lab. */
export function labAddress(item) {
  return '/lab/' + item.folder;
}

/* The item to show: the one named, or the newest when none is. */
export function labItemNamed(folder) {
  return LAB_ITEMS.find((item) => item.folder === folder) || LAB_ITEMS[LAB_ITEMS.length - 1];
}
