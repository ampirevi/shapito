CREATE TABLE IF NOT EXISTS moderators (
 telegram_user_id TEXT PRIMARY KEY, role TEXT NOT NULL, chat_id TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS visitor_comments (
 id TEXT PRIMARY KEY, post_id TEXT NOT NULL, alias TEXT NOT NULL, text TEXT NOT NULL,
 created_at INTEGER NOT NULL, hidden INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS visitor_comments_post ON visitor_comments(post_id,created_at);
CREATE TABLE IF NOT EXISTS suggestions (
 id TEXT PRIMARY KEY, alias TEXT NOT NULL, text TEXT NOT NULL, url TEXT NOT NULL,
 created_at INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'pending',
 comments TEXT NOT NULL DEFAULT '[]', ai_done INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS suggestions_status ON suggestions(status,created_at);
CREATE TABLE IF NOT EXISTS visitor_limits (
 bucket TEXT PRIMARY KEY, count INTEGER NOT NULL DEFAULT 0, expires INTEGER NOT NULL
);