-- Album Poster gallery: only what a public poster needs.
CREATE TABLE IF NOT EXISTS posters (
  id        TEXT PRIMARY KEY,
  name      TEXT NOT NULL,              -- display name typed by the author
  year      INTEGER,                    -- optional period
  month     INTEGER,
  algorithm TEXT NOT NULL,              -- engine version, e.g. 0.4.0
  created   TEXT NOT NULL,              -- ISO date of publication
  image     BLOB NOT NULL,              -- WebP or JPEG, at most 900 KB
  mime      TEXT NOT NULL,
  size      INTEGER NOT NULL,
  reports   INTEGER NOT NULL DEFAULT 0,
  hidden    INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS posters_newest ON posters (hidden, created DESC, id DESC);

-- one report per connection and poster (the connection is a salted hash)
CREATE TABLE IF NOT EXISTS reports (
  poster_id TEXT NOT NULL,
  ip_hash   TEXT NOT NULL,
  created   TEXT NOT NULL,
  PRIMARY KEY (poster_id, ip_hash)
);

-- rate limit: publications per connection in the last hour, and per day
CREATE TABLE IF NOT EXISTS submissions (
  ip_hash TEXT NOT NULL,
  created TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS submissions_by_ip ON submissions (ip_hash, created);
CREATE INDEX IF NOT EXISTS submissions_by_time ON submissions (created);
