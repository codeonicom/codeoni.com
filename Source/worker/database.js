// The database tables used by guest accounts and reactions, and a helper that
// creates them the first time they are needed.
//
//   accounts   one row per visitor who has done something worth remembering.
//              kind is 'guest' for now; a guest can later become a full account.
//   reactions  one row per account per blog post: the reaction that account chose.
//   counters   running totals by name (also used by worker/counters.js).
//
// Times are stored as seconds since 1970.

const CREATE_TABLES = [
  "CREATE TABLE IF NOT EXISTS accounts (id TEXT PRIMARY KEY, kind TEXT NOT NULL DEFAULT 'guest', created INTEGER NOT NULL, last_seen INTEGER NOT NULL)",
  'CREATE INDEX IF NOT EXISTS accounts_by_last_seen ON accounts (kind, last_seen)',
  'CREATE TABLE IF NOT EXISTS reactions (account TEXT NOT NULL, post TEXT NOT NULL, kind TEXT NOT NULL, created INTEGER NOT NULL, PRIMARY KEY (account, post))',
  'CREATE TABLE IF NOT EXISTS counters (name TEXT PRIMARY KEY, n INTEGER NOT NULL)'
];

export function secondsNow() {
  return Math.floor(Date.now() / 1000);
}

/*
 * Runs some database work. If it fails, the tables are probably not there yet:
 * creates them and tries once more. This saves a separate set-up step.
 */
export async function withTables(env, work) {
  try {
    return await work();
  } catch {
    await env.DB.batch(CREATE_TABLES.map((statement) => env.DB.prepare(statement)));
    return await work();
  }
}
