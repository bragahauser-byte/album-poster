// A small stand-in for Cloudflare D1 over node:sqlite, for tests and the
// local server. Same calls the worker uses: prepare().bind().first/all/run,
// and batch().
import { DatabaseSync } from "node:sqlite"
import { readFileSync, readdirSync } from "node:fs"

export function openD1(file = ":memory:") {
  const db = new DatabaseSync(file)
  const dir = new URL("./migrations/", import.meta.url)
  for (const f of readdirSync(dir).sort()) db.exec(readFileSync(new URL(f, dir), "utf8"))
  const stmt = (sql, args = []) => ({
    bind: (...a) => stmt(sql, a),
    first: async () => db.prepare(sql).get(...args) ?? null,
    all: async () => ({ results: db.prepare(sql).all(...args) }),
    run: async () => { const r = db.prepare(sql).run(...args); return { meta: { changes: r.changes } } },
    _run: () => db.prepare(sql).run(...args),
  })
  return {
    prepare: (sql) => stmt(sql),
    batch: async (list) => { db.exec("BEGIN"); try { for (const s of list) s._run(); db.exec("COMMIT") } catch (e) { db.exec("ROLLBACK"); throw e } return [] },
    raw: db,
  }
}
