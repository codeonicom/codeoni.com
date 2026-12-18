// The reactions a visitor can leave on a blog post. Both the server
// (worker/reactions.js) and the browser (reactions.js) read this list, so a
// new reaction is added here once. The label is what the tooltip says.

export const REACTIONS = [
  { kind: 'useful', symbol: '👍', label: 'Useful' },
  { kind: 'love', symbol: '❤️', label: 'Love it' },
  { kind: 'fun', symbol: '😄', label: 'Fun' },
  { kind: 'think', symbol: '🤔', label: 'Made me think' },
  { kind: 'dislike', symbol: '👎', label: 'Not for me' },
];

/* The name under which one kind of reaction to one post is counted, such as "reaction:/blog/hello-i-am-pasan:love". */
export function reactionCountName(postPath, kind) {
  return 'reaction:' + postPath + ':' + kind;
}
