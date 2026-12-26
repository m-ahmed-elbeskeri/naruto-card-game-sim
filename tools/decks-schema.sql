-- Community decks (Cloudflare D1, same database as ranked play). Apply with:
--   npx wrangler d1 execute narutcgsim-ranked --remote --file tools/decks-schema.sql
-- A deck is published by a player profile (see ranked-schema.sql) and can be copied, liked and reported by anyone.

CREATE TABLE IF NOT EXISTS decks (
  id TEXT PRIMARY KEY,
  author TEXT NOT NULL,                  -- players.id
  name TEXT NOT NULL,
  descr TEXT NOT NULL DEFAULT '',
  leader TEXT NOT NULL,
  color TEXT NOT NULL,
  cards TEXT NOT NULL,                   -- JSON { id: count }
  search TEXT NOT NULL,                  -- lower-case name, description, author and card names, for search
  created INTEGER NOT NULL,
  likes INTEGER NOT NULL DEFAULT 0,
  copies INTEGER NOT NULL DEFAULT 0,
  reports INTEGER NOT NULL DEFAULT 0,
  hidden INTEGER NOT NULL DEFAULT 0      -- 1 once 3 people have reported it
);
CREATE INDEX IF NOT EXISTS decks_new ON decks (hidden, created);
CREATE INDEX IF NOT EXISTS decks_top ON decks (hidden, likes);
CREATE INDEX IF NOT EXISTS decks_author ON decks (author, created);

CREATE TABLE IF NOT EXISTS deck_likes (deck TEXT NOT NULL, player TEXT NOT NULL, PRIMARY KEY (deck, player));
CREATE TABLE IF NOT EXISTS deck_reports (deck TEXT NOT NULL, who TEXT NOT NULL, PRIMARY KEY (deck, who));
CREATE TABLE IF NOT EXISTS deck_copies (deck TEXT NOT NULL, who TEXT NOT NULL, PRIMARY KEY (deck, who));
