import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";

export class AppError extends Error {
  constructor(status, message, retryAfter = 0, code = undefined) {
    super(message);
    this.status = status;
    this.retryAfter = retryAfter;
    this.code = code;
  }
}

// One persistent ledger shared by text, vision, speech and all users.
export class Store {
  constructor(path, { daily = 45, minute = 15, perUser = 12 } = {}) {
    if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
    this.db = new DatabaseSync(path);
    this.limits = { daily, minute, perUser };
    this.db.exec(`
      PRAGMA journal_mode=WAL;
      CREATE TABLE IF NOT EXISTS attempts (
        id INTEGER PRIMARY KEY, at INTEGER NOT NULL, actor TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS attempts_at ON attempts(at);
      CREATE INDEX IF NOT EXISTS attempts_actor_at ON attempts(actor, at);
      CREATE TABLE IF NOT EXISTS cache (
        key TEXT PRIMARY KEY, value BLOB NOT NULL, expires INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY, value TEXT NOT NULL
      );
    `);
  }

  readSettings() {
    const row = this.db
      .prepare("SELECT value FROM settings WHERE key = 'app'")
      .get();
    if (!row) return null;
    try {
      return JSON.parse(String(row.value));
    } catch {
      return null;
    }
  }

  writeSettings(value) {
    this.db
      .prepare("INSERT OR REPLACE INTO settings(key, value) VALUES('app', ?)")
      .run(JSON.stringify(value));
    return value;
  }

  usage(now = Date.now()) {
    const row = this.db
      .prepare(
        "SELECT count(*) AS n, min(at) AS first FROM attempts WHERE at > ?",
      )
      .get(now - 86400000);
    const used = Number(row.n);
    return {
      used,
      limit: this.limits.daily,
      remaining: Math.max(0, this.limits.daily - used),
      resetsAt: new Date(
        row.first == null ? now + 86400000 : Number(row.first) + 86400000,
      ).toISOString(),
    };
  }

  // `perUserLimit` consente di applicare il limite del ruolo dell'utente;
  // se assente si usa il valore globale (utenti ospiti o ruolo sconosciuto).
  reserve(actor, now = Date.now(), perUserLimit = this.limits.perUser) {
    this.db.exec("BEGIN IMMEDIATE");
    try {
      const cutoff = now - 86400000;
      if (this.usage(now).remaining === 0) {
        throw new AppError(
          429,
          "Budget gratuito delle ultime 24 ore esaurito. I materiali salvati restano disponibili.",
          Math.max(
            1,
            Math.ceil((Date.parse(this.usage(now).resetsAt) - now) / 1000),
          ),
        );
      }
      const recent = this.db
        .prepare(
          "SELECT count(*) AS n, min(at) AS first FROM attempts WHERE at > ?",
        )
        .get(now - 60000);
      if (Number(recent.n) >= this.limits.minute) {
        throw new AppError(
          429,
          "Pausa breve per proteggere la quota gratuita. Riprova tra un minuto.",
          Math.max(1, Math.ceil((Number(recent.first) + 60000 - now) / 1000)),
        );
      }
      const personal = this.db
        .prepare(
          "SELECT count(*) AS n, min(at) AS first FROM attempts WHERE actor = ? AND at > ?",
        )
        .get(actor, cutoff);
      if (Number(personal.n) >= perUserLimit) {
        throw new AppError(
          429,
          "Hai raggiunto il tuo budget giornaliero. Ripassa i materiali gia creati.",
          Math.max(
            1,
            Math.ceil((Number(personal.first) + 86400000 - now) / 1000),
          ),
        );
      }
      this.db
        .prepare("INSERT INTO attempts(at, actor) VALUES (?, ?)")
        .run(now, actor);
      this.db
        .prepare("DELETE FROM attempts WHERE at < ?")
        .run(cutoff - 86400000);
      this.db.exec("COMMIT");
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }

  get(key) {
    const row = this.db
      .prepare("SELECT value FROM cache WHERE key = ? AND expires > ?")
      .get(key, Date.now());
    return row ? Buffer.from(row.value) : null;
  }

  put(key, value, ttl = 86400000) {
    this.db.prepare("DELETE FROM cache WHERE expires <= ?").run(Date.now());
    // Only generated outputs are cached; these can include document transcripts.
    const size = Number(
      this.db
        .prepare("SELECT coalesce(sum(length(value)), 0) AS n FROM cache")
        .get().n,
    );
    if (size + value.length > 100 * 1024 * 1024) {
      this.db.exec(
        "DELETE FROM cache WHERE key IN (SELECT key FROM cache ORDER BY expires LIMIT 20)",
      );
    }
    this.db
      .prepare("INSERT OR REPLACE INTO cache(key,value,expires) VALUES(?,?,?)")
      .run(key, value, Date.now() + ttl);
  }
  close() {
    this.db.close();
  }
}
