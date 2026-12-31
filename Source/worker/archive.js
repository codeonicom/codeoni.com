// The clean start. Before the site opened to the public its visitors were
// mostly its author, testing. This keeps those totals for good and sets the
// running ones back to zero, in one step that can happen only once.
//
//   count_archives    one row: when the totals were kept, and whether the reactions were reset too
//   archived_counts   the totals as they stood then, one row per name. The names are those in
//                     "counters", and "visits:human" and "visits:bot" for the two in "visits".
//
// What is reset: page loads (visits), views of posts, plays of games and the
// totals of the tools. What is kept: saved links and their pictures, guest
// accounts and, unless the owner asks otherwise, the reactions people chose.
import { createTables, secondsNow } from './database.js';

const ARCHIVE = 'before-launch';
const REACTIONS = "name LIKE 'reaction:%'";

const READ_ARCHIVE = 'SELECT taken, reactions_reset FROM count_archives WHERE name = ?';
const READ_ARCHIVED = 'SELECT name, n FROM archived_counts WHERE archive = ?';
const READ_NOW =
  "SELECT 'visits:' || kind AS name, n FROM visits UNION ALL SELECT name, n FROM counters";
const READ_VISITS_NOW = "SELECT 'visits:' || kind AS name, n FROM visits";
const READ_COUNTERS_NOW = 'SELECT name, n FROM counters';

// Fails when there is an archive already, because its name is the primary key.
const OPEN_ARCHIVE = 'INSERT INTO count_archives (name, taken, reactions_reset) VALUES (?, ?, ?)';
const KEEP_TOTALS =
  'INSERT INTO archived_counts (archive, name, n) SELECT ?, name, n FROM (' + READ_NOW + ')';
const RESET_VISITS = 'UPDATE visits SET n = 0';
const RESET_COUNTERS = 'UPDATE counters SET n = 0 WHERE NOT ' + REACTIONS;
const RESET_REACTION_TOTALS = 'UPDATE counters SET n = 0 WHERE ' + REACTIONS;
const FORGET_REACTIONS = 'DELETE FROM reactions';

/* The rows of a read. A table that is not there yet has none; it is not created, because a read changes nothing. */
async function rowsOf(statement) {
  try {
    return (await statement.all()).results;
  } catch (problem) {
    if (/no such table/i.test(String(problem))) return [];
    throw problem;
  }
}

/* Rows of { name, n } as { visits: { human, bot }, counts: { "game:reversi": 12 } }. */
function totalsFrom(rows) {
  const totals = { visits: { human: 0, bot: 0 }, counts: {} };
  for (const { name, n } of rows) {
    if (name.startsWith('visits:')) totals.visits[name.slice('visits:'.length)] = n;
    else totals.counts[name] = n;
  }
  return totals;
}

/* The totals as they stand now. */
export async function totalsNow(env) {
  const [visits, counters] = await Promise.all([
    rowsOf(env.DB.prepare(READ_VISITS_NOW)),
    rowsOf(env.DB.prepare(READ_COUNTERS_NOW)),
  ]);
  return totalsFrom([...visits, ...counters]);
}

/* The totals that were kept: { taken, reactionsReset, visits, counts }. Null until the clean start has been made. */
export async function readArchive(env) {
  const [archive] = await rowsOf(env.DB.prepare(READ_ARCHIVE).bind(ARCHIVE));
  if (!archive) return null;
  const rows = await rowsOf(env.DB.prepare(READ_ARCHIVED).bind(ARCHIVE));
  return {
    taken: archive.taken,
    reactionsReset: Boolean(archive.reactions_reset),
    ...totalsFrom(rows),
  };
}

/* True when a total that would be reset is above zero. */
export function hasSomethingToReset({ visits, counts }) {
  const resettable = Object.entries(counts).filter(([name]) => !name.startsWith('reaction:'));
  return [...Object.values(visits), ...resettable.map(([, n]) => n)].some((n) => n > 0);
}

/*
 * Keeps every total and sets the running ones to zero. A batch is one
 * transaction: either all of it happens or none, so nothing can be reset that
 * was not kept, and a count that arrives meanwhile falls wholly before or after.
 *
 * Returns { archive } when it was done, or { refused, archive } when it was
 * not: "already done" (with the archive there is) or "nothing counted".
 */
export async function startAgain(env, { withReactions = false } = {}) {
  const earlier = await readArchive(env);
  if (earlier) return { refused: 'already done', archive: earlier };
  if (!hasSomethingToReset(await totalsNow(env)))
    return { refused: 'nothing counted', archive: null };

  await createTables(env);
  const steps = [
    env.DB.prepare(OPEN_ARCHIVE).bind(ARCHIVE, secondsNow(), withReactions ? 1 : 0),
    env.DB.prepare(KEEP_TOTALS).bind(ARCHIVE),
    env.DB.prepare(RESET_VISITS),
    env.DB.prepare(RESET_COUNTERS),
  ];
  // The totals and the choices behind them go together, or a post would show a choice nobody counted.
  if (withReactions)
    steps.push(env.DB.prepare(RESET_REACTION_TOTALS), env.DB.prepare(FORGET_REACTIONS));

  try {
    await env.DB.batch(steps);
  } catch (problem) {
    // Pressed twice at the same moment: the other one made the archive, and this one changed nothing.
    const other = await readArchive(env);
    if (other) return { refused: 'already done', archive: other };
    throw problem;
  }
  return { archive: await readArchive(env) };
}
