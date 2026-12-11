-- 後援会入会フォーム（/koenkai）の保存先 = 後援会の名簿。Cloudflare D1 の名簿専用データベース
-- （サイトの環境変数 CF_D1_SUPPORTERS_DATABASE_ID が指すDB）。
-- 声のデータ（koe-live）と一緒に書き出されないよう、わざと別のデータベースにしている。koe-live には流さないこと。
-- 書き込み: /api/koenkai（Vercel から D1 の HTTP API。挿入だけ。サイトから読み出す API は無い）。
-- 適用: npx wrangler d1 execute <名簿用DBの名前> --remote --file=d1/migrations/0002_supporters.sql
--
-- 保存するもの: 氏名・ふりがな・郵便番号・住所・メール・電話・年代・職業・メッセージ・同意の有無・入口（source）。
-- 保存しないもの: IP アドレス・ユーザーエージェント・ハニーポット欄（website）の値・LINE の ID。
-- 日時は ISO 8601 の UTC 文字列（末尾 Z）。真偽は INTEGER の 0/1。ID は UUID（サイト側で作る）。
--
-- Supabase からのデータ移行は別作業（このファイルはテーブルを作るだけ）。
-- 列の対応（Supabase public.supporters → D1 supporters。名前はすべて同じ、1:1）:
--   id          uuid         → id          TEXT（uuid の文字列そのまま）
--   created_at  timestamptz  → created_at  TEXT（UTC に直し YYYY-MM-DDTHH:MM:SS.sssZ にそろえる）
--   name        text         → name        TEXT
--   name_kana   text         → name_kana   TEXT
--   postal_code text         → postal_code TEXT
--   address     text         → address     TEXT
--   email       text         → email       TEXT
--   phone       text         → phone       TEXT
--   age_group   text         → age_group   TEXT（フォームの7区分のみ。ほかの値があれば移行前に確認）
--   occupation  text         → occupation  TEXT
--   message     text         → message     TEXT
--   agreed      boolean      → agreed      INTEGER 0/1
--   source      text         → source      TEXT
-- ※ Supabase 側の定義はリポジトリに無く、列はコードの読み書きから起こした。移行前に実テーブルの列と突き合わせること。

CREATE TABLE IF NOT EXISTS supporters (
  id          TEXT PRIMARY KEY,
  created_at  TEXT NOT NULL CHECK (created_at LIKE '____-__-__T__:__:__%Z'),
  name        TEXT NOT NULL,
  name_kana   TEXT,
  postal_code TEXT,
  address     TEXT,
  email       TEXT,
  phone       TEXT,
  age_group   TEXT CHECK (age_group IS NULL OR age_group IN (
                '10代', '20代', '30代', '40代', '50代', '60代', '70代以上')),
  occupation  TEXT,
  message     TEXT,
  agreed      INTEGER NOT NULL DEFAULT 0 CHECK (agreed IN (0, 1)),
  source      TEXT
);

-- 名簿を新しい順に見る・期間で書き出すとき用
CREATE INDEX IF NOT EXISTS supporters_created_at_idx ON supporters (created_at);
