-- D1 schema for Family Expenses (already applied to the production database)
CREATE TABLE IF NOT EXISTS families(id TEXT PRIMARY KEY,name TEXT NOT NULL,owner_id TEXT,fkey TEXT NOT NULL,rev INTEGER NOT NULL DEFAULT 0,created_at INTEGER NOT NULL,active INTEGER NOT NULL DEFAULT 1);
CREATE TABLE IF NOT EXISTS docs(family_id TEXT NOT NULL,col TEXT NOT NULL,id TEXT NOT NULL,json TEXT NOT NULL,rev INTEGER NOT NULL,deleted INTEGER NOT NULL DEFAULT 0,PRIMARY KEY(family_id,col,id));
CREATE INDEX IF NOT EXISTS docs_rev ON docs(family_id,rev);
CREATE TABLE IF NOT EXISTS phones(mobile TEXT PRIMARY KEY,family_id TEXT NOT NULL,member_id TEXT NOT NULL);
CREATE UNIQUE INDEX IF NOT EXISTS phones_member ON phones(family_id,member_id);
CREATE TABLE IF NOT EXISTS invites(token TEXT PRIMARY KEY,family_id TEXT NOT NULL,created_at INTEGER NOT NULL,expires_at INTEGER NOT NULL,revoked INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS attempts(k TEXT PRIMARY KEY,n INTEGER NOT NULL,ts INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS login_tokens(token TEXT PRIMARY KEY,family_id TEXT NOT NULL,member_id TEXT NOT NULL,created_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS login_tokens_family ON login_tokens(family_id);
CREATE TABLE IF NOT EXISTS push_subs(endpoint TEXT PRIMARY KEY,family_id TEXT NOT NULL,member_id TEXT NOT NULL,created_at INTEGER);
