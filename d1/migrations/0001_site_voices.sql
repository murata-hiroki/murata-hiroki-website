-- サイトの「声を届ける」フォーム（LIFF /koe）の保存先。Cloudflare D1（koe-live）。
-- 書き込み: /api/koe（Vercel から D1 の HTTP API）。読み出し・更新: /admin/voices → /api/admin/voices, /api/admin/voices/[id], /api/reply。
-- 適用: npx wrangler d1 execute koe-live --remote --file=d1/migrations/0001_site_voices.sql
--
-- 保存するもの: 声の本文・カテゴリ・地域、返信を希望した人の名前と連絡先（任意）、
--               LINE の userId（ID トークンを検証できたときだけ。返信の宛先にだけ使い、管理画面にも生では出さない）、
--               返信した文面と日時。
-- 保存しないもの: IP アドレス・ユーザーエージェント・LINE のプロフィール画像。
-- 後援会の名簿（supporters）はここに置かない（別DB。0002_supporters.sql）。
-- 日時は ISO 8601 の UTC 文字列（末尾 Z）。真偽は INTEGER の 0/1。配列は JSON 文字列。ID は UUID（サイト側で作る）。
--
-- Supabase からのデータ移行は別作業（このファイルはテーブルを作るだけ）。
-- 列の対応（Supabase public.voices → D1 site_voices。名前はすべて同じ、1:1）:
--   id           uuid                → id           TEXT（uuid の文字列そのまま）
--   created_at   timestamptz         → created_at   TEXT（UTC に直し toISOString 形式 YYYY-MM-DDTHH:MM:SS.sssZ にそろえる。並び順が文字列比較のため）
--   line_user_id text                → line_user_id TEXT
--   display_name text                → display_name TEXT
--   categories   text[]（推定）      → categories   TEXT（JSON 配列。例 ["子育て・教育","道路・交通"]）
--   area         text                → area         TEXT
--   message      text                → message      TEXT
--   wants_reply  boolean             → wants_reply  INTEGER 0/1
--   contact_name text                → contact_name TEXT
--   contact      text                → contact      TEXT
--   source       text                → source       TEXT
--   status       text（既定 'new'）  → status       TEXT（'new' / 'replied' / 'closed'。ほかの値があれば移行前に確認）
--   replied_at   timestamptz         → replied_at   TEXT（created_at と同じ形式）
--   reply_text   text                → reply_text   TEXT
-- ※ Supabase 側の定義はリポジトリに無く、列はコードの読み書きから起こした。移行前に実テーブルの列と突き合わせること。

CREATE TABLE IF NOT EXISTS site_voices (
  id           TEXT PRIMARY KEY,
  created_at   TEXT NOT NULL CHECK (created_at LIKE '____-__-__T__:__:__%Z'),
  line_user_id TEXT,
  display_name TEXT,
  categories   TEXT NOT NULL CHECK (json_valid(categories) AND json_type(categories) = 'array'),
  area         TEXT,
  message      TEXT,
  wants_reply  INTEGER NOT NULL DEFAULT 0 CHECK (wants_reply IN (0, 1)),
  contact_name TEXT,
  contact      TEXT,
  source       TEXT,
  status       TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'replied', 'closed')),
  replied_at   TEXT CHECK (replied_at IS NULL OR replied_at LIKE '____-__-__T__:__:__%Z'),
  reply_text   TEXT
);

-- 管理画面の一覧: 新しい順に100件（フィルタ all）
CREATE INDEX IF NOT EXISTS site_voices_created_at_idx ON site_voices (created_at DESC);
-- 管理画面の一覧: status で絞って新しい順（pending / contactable / replied / closed）
CREATE INDEX IF NOT EXISTS site_voices_status_created_at_idx ON site_voices (status, created_at DESC);
