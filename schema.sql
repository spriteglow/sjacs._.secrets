-- SJACS Secrets 投稿平台 — D1 schema
-- Run once after creating the D1 database (see README).

CREATE TABLE IF NOT EXISTS submissions (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  code        TEXT NOT NULL UNIQUE,
  identity    TEXT NOT NULL CHECK (identity IN ('Form 1 ~ 3', 'Form 4 ~ 6', 'Staff')),
  title       TEXT NOT NULL,
  body        TEXT NOT NULL DEFAULT '',
  threads     INTEGER NOT NULL DEFAULT 0,
  photo_data  TEXT,
  photo_x     REAL NOT NULL DEFAULT 0,
  photo_y     REAL NOT NULL DEFAULT 0,
  photo_scale REAL NOT NULL DEFAULT 1,
  status      TEXT NOT NULL DEFAULT 'pending'
              CHECK (status IN ('pending', 'approved', 'published', 'rejected', 'withdrawn')),
  post_number INTEGER,
  created_at  TEXT NOT NULL,
  updated_at  TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_submissions_status_created
  ON submissions (status, created_at, id);
