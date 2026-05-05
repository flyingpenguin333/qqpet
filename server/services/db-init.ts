import { getDb } from "./db.js";

export function initDatabase() {
  const db = getDb();

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      qq_openid TEXT UNIQUE,
      nickname TEXT,
      created_at INTEGER NOT NULL DEFAULT (unixepoch('now') * 1000)
    );

    CREATE TABLE IF NOT EXISTS pet_states (
      user_id TEXT PRIMARY KEY REFERENCES users(id),
      mood INTEGER NOT NULL DEFAULT 50 CHECK(mood BETWEEN 0 AND 100),
      exp INTEGER NOT NULL DEFAULT 0 CHECK(exp >= 0),
      stage TEXT NOT NULL DEFAULT 'egg' CHECK(stage IN ('egg','larva','teen','adult')),
      current_action TEXT NOT NULL DEFAULT 'idle',
      last_active_at INTEGER NOT NULL DEFAULT (unixepoch('now') * 1000),
      created_at INTEGER NOT NULL DEFAULT (unixepoch('now') * 1000),
      updated_at INTEGER NOT NULL DEFAULT (unixepoch('now') * 1000)
    );

    CREATE TABLE IF NOT EXISTS tasks (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id),
      title TEXT NOT NULL,
      description TEXT,
      deadline INTEGER,
      completed_at INTEGER,
      source TEXT NOT NULL DEFAULT 'manual' CHECK(source IN ('qq','simulation','manual')),
      created_at INTEGER NOT NULL DEFAULT (unixepoch('now') * 1000)
    );

    CREATE TABLE IF NOT EXISTS focus_sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id),
      duration_min INTEGER NOT NULL,
      started_at INTEGER NOT NULL,
      ended_at INTEGER,
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','completed','stopped')),
      completed_min REAL,
      created_at INTEGER NOT NULL DEFAULT (unixepoch('now') * 1000)
    );

    CREATE TABLE IF NOT EXISTS simulations (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id),
      task_title TEXT NOT NULL,
      deadline INTEGER,
      free_text TEXT,
      steps_json TEXT NOT NULL DEFAULT '[]',
      current_step INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'generating' CHECK(status IN ('generating','active','success','failed')),
      created_at INTEGER NOT NULL DEFAULT (unixepoch('now') * 1000)
    );

    CREATE TABLE IF NOT EXISTS qq_quota (
      date TEXT PRIMARY KEY,
      used INTEGER NOT NULL DEFAULT 0
    );

    CREATE INDEX IF NOT EXISTS idx_tasks_user ON tasks(user_id);
    CREATE INDEX IF NOT EXISTS idx_tasks_deadline ON tasks(user_id, deadline);
    CREATE INDEX IF NOT EXISTS idx_focus_user_status ON focus_sessions(user_id, status);
    CREATE INDEX IF NOT EXISTS idx_sims_user ON simulations(user_id);
  `);

  console.log("Database initialized");
}
