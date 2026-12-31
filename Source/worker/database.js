// The database tables used by guest accounts, reactions, saved links and counts, and a helper that
// creates them the first time they are needed.
//
//   accounts   one row per visitor who has done something worth remembering.
//              kind is 'guest' for now; a guest can later become a full account.
//   reactions  one row per account per blog post: the reaction that account chose.
//   counters   running totals by name (see worker/counters.js).
//   visits     page loads by people and by bots: one row per kind (see worker/visit-counter.js).
//              The visit counter also creates it by itself when it is missing.
//   links      one row per saved link (see worker/links.js).
//   count_archives, archived_counts   the totals from before the launch (see worker/archive.js).
//   link_snapshots  a picture of a saved page, for links that have one (see worker/snapshots.js).
//
// Times are stored as seconds since 1970.

// The two tables that the counting code creates by itself, each with its own retry.
export const CREATE_COUNTERS_TABLE =
  'CREATE TABLE IF NOT EXISTS counters (name TEXT PRIMARY KEY, n INTEGER NOT NULL)';
export const CREATE_VISITS_TABLE =
  'CREATE TABLE IF NOT EXISTS visits (kind TEXT PRIMARY KEY, n INTEGER NOT NULL)';

const CREATE_TABLES = [
  "CREATE TABLE IF NOT EXISTS accounts (id TEXT PRIMARY KEY, kind TEXT NOT NULL DEFAULT 'guest', created INTEGER NOT NULL, last_seen INTEGER NOT NULL)",
  'CREATE INDEX IF NOT EXISTS accounts_by_last_seen ON accounts (kind, last_seen)',
  'CREATE TABLE IF NOT EXISTS reactions (account TEXT NOT NULL, post TEXT NOT NULL, kind TEXT NOT NULL, created INTEGER NOT NULL, PRIMARY KEY (account, post))',
  CREATE_COUNTERS_TABLE,
  "CREATE TABLE IF NOT EXISTS links (code TEXT PRIMARY KEY, url TEXT NOT NULL UNIQUE, title TEXT NOT NULL, site TEXT NOT NULL, author TEXT NOT NULL DEFAULT '', type TEXT NOT NULL, topics TEXT NOT NULL DEFAULT '[]', summary TEXT NOT NULL DEFAULT '', notes TEXT NOT NULL DEFAULT '[]', private INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL, updated INTEGER NOT NULL)",
  'CREATE TABLE IF NOT EXISTS link_snapshots (code TEXT PRIMARY KEY, image BLOB NOT NULL, taken INTEGER NOT NULL)',
  CREATE_VISITS_TABLE,
  'CREATE TABLE IF NOT EXISTS count_archives (name TEXT PRIMARY KEY, taken INTEGER NOT NULL, reactions_reset INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS archived_counts (archive TEXT NOT NULL, name TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (archive, name))',
];

export function secondsNow() {
  return Math.floor(Date.now() / 1000);
}

/* Creates every table that is not there yet. */
export async function createTables(env) {
  await env.DB.batch(CREATE_TABLES.map((statement) => env.DB.prepare(statement)));
}

/*
 * Runs some database work. If it fails, the tables are probably not there yet:
 * creates them and tries once more. This saves a separate set-up step.
 */
export async function withTables(env, work) {
  try {
    return await work();
  } catch {
    await createTables(env);
    return await work();
  }
}
