CREATE TABLE IF NOT EXISTS members (
 role TEXT PRIMARY KEY, alias TEXT NOT NULL, channel TEXT UNIQUE NOT NULL, chat_id TEXT UNIQUE NOT NULL,
 created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS claims (
 code TEXT PRIMARY KEY, role TEXT NOT NULL, alias TEXT NOT NULL, channel TEXT NOT NULL,
 expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS claim_channel ON claims(channel,expires_at);
CREATE TABLE IF NOT EXISTS posts (
 id TEXT PRIMARY KEY, role TEXT NOT NULL, alias TEXT NOT NULL, channel TEXT NOT NULL,
 message_id INTEGER NOT NULL, created_at INTEGER NOT NULL, text TEXT NOT NULL,
 media_kind TEXT, file_id TEXT, preview_id TEXT, file_size INTEGER, comments TEXT NOT NULL DEFAULT '[]',
 ai_done INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS posts_time ON posts(created_at DESC);
