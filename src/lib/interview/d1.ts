/**
 * AIインタビューの保存先: Cloudflare D1（HTTP API）。サーバー専用。
 * テーブル定義は murata-koe-live リポジトリの d1/migrations/0003_create_interviews.sql。
 *
 * クエリは共通の src/lib/d1.ts を通す。必要な環境変数（Vercel / .env.local。値はリポジトリに書かない）:
 *   CF_ACCOUNT_ID       … Cloudflare のアカウントID
 *   CF_D1_DATABASE_ID   … D1 データベース koe-live の ID
 *   CF_D1_API_TOKEN     … 権限「Account › D1 › Edit」だけのトークン
 */

import { d1Configured as d1ConfiguredFor, d1DatabaseId, d1Query } from '@/lib/d1';

export { D1QueryError, D1UnavailableError } from '@/lib/d1';

export type InterviewRow = {
  theme: string;
  age_group: string | null;
  kids_age: string[] | null;
  residence: string | null;
  transcript: { role: string; text: string }[];
  summary: string;
  subtopic: string;
  category: string;
  pii_masked: boolean;
  consent_public: true;
};

export function d1Configured(): boolean {
  return d1ConfiguredFor('main');
}

const INSERT_SQL =
  'INSERT INTO interviews (id, created_at, theme, age_group, kids_age, residence, transcript, summary, ' +
  'subtopic, category, pii_masked, consent_public) ' +
  'VALUES (?, ?, ?, NULLIF(?, \'\'), NULLIF(?, \'\'), NULLIF(?, \'\'), ?, ?, ?, ?, CAST(? AS INTEGER), CAST(? AS INTEGER))';

/** 1件保存する。D1 の HTTP API はパラメータを文字列で渡す。 */
export async function insertInterview(row: InterviewRow): Promise<void> {
  const params = [
    crypto.randomUUID(),
    new Date().toISOString(),
    row.theme,
    row.age_group ?? '',
    row.kids_age && row.kids_age.length > 0 ? JSON.stringify(row.kids_age) : '',
    row.residence ?? '',
    JSON.stringify(row.transcript),
    row.summary,
    row.subtopic,
    row.category,
    row.pii_masked ? '1' : '0',
    '1',
  ];
  // エラーには本文を入れない（コードだけ。src/lib/d1.ts）
  await d1Query(d1DatabaseId('main'), INSERT_SQL, params);
}
