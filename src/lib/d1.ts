/**
 * Cloudflare D1（HTTP API）への共通クエリ関数。サーバー専用。
 * クライアントコンポーネントから import しないこと（トークンを使うため）。
 *
 * 必要な環境変数（Vercel / .env.local。値はリポジトリに書かない）:
 *   CF_ACCOUNT_ID                 … Cloudflare のアカウントID
 *   CF_D1_API_TOKEN               … 権限「Account › D1 › Edit」だけのトークン
 *   CF_D1_DATABASE_ID             … D1 koe-live の ID（声 site_voices / AIインタビュー interviews）
 *   CF_D1_SUPPORTERS_DATABASE_ID  … 後援会名簿（supporters）専用の D1 の ID。
 *                                   声のデータと一緒に書き出されないよう、わざと別のDBにしている。
 *
 * 開発用（NODE_ENV !== 'production' のときだけ有効）:
 *   D1_LOCAL_SQLITE_DIR … 指定すると Cloudflare へは送らず、このフォルダの
 *                          <databaseId>.sqlite（node:sqlite）に読み書きする。本番では無視される。
 */

export class D1UnavailableError extends Error {}
export class D1QueryError extends Error {}

export type D1Database = 'main' | 'supporters';

export type D1Result<T> = { rows: T[]; changes: number };

const DATABASE_ENV: Record<D1Database, string> = {
  main: 'CF_D1_DATABASE_ID',
  supporters: 'CF_D1_SUPPORTERS_DATABASE_ID',
};

function localDir(): string | null {
  if (process.env.NODE_ENV === 'production') return null;
  return process.env.D1_LOCAL_SQLITE_DIR || null;
}

/** データベースの ID を返す。設定が足りなければ D1UnavailableError。 */
export function d1DatabaseId(db: D1Database): string {
  const id = process.env[DATABASE_ENV[db]];
  if (!id) throw new D1UnavailableError('D1 env vars are missing');
  if (!localDir() && (!process.env.CF_ACCOUNT_ID || !process.env.CF_D1_API_TOKEN)) {
    throw new D1UnavailableError('D1 env vars are missing');
  }
  return id;
}

export function d1Configured(db: D1Database): boolean {
  try {
    d1DatabaseId(db);
    return true;
  } catch {
    return false;
  }
}

type D1ApiResponse<T> = {
  success?: boolean;
  errors?: { code?: number }[];
  result?: { success?: boolean; results?: T[]; meta?: { changes?: number } }[];
};

/**
 * SQL を1文実行する。パラメータは必ず ? で渡す（文字列結合で値を SQL に入れない）。
 * D1 の HTTP API はパラメータを文字列で渡すため、NULL は NULLIF(?, '')、真偽は CAST(? AS INTEGER) で受ける。
 * エラーには行の中身（声の本文・名簿）を入れない。コードだけを持たせる。
 */
export async function d1Query<T = Record<string, unknown>>(
  databaseId: string,
  sql: string,
  params: string[] = [],
): Promise<D1Result<T>> {
  const dir = localDir();
  if (dir) {
    const { localQuery } = await import('./d1Local');
    return localQuery<T>(dir, databaseId, sql, params);
  }

  const accountId = process.env.CF_ACCOUNT_ID;
  const token = process.env.CF_D1_API_TOKEN;
  if (!accountId || !token) throw new D1UnavailableError('D1 env vars are missing');

  const url = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/d1/database/${encodeURIComponent(databaseId)}/query`;
  let res: Response;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ sql, params }),
      signal: AbortSignal.timeout(10_000),
      cache: 'no-store',
    });
  } catch (e) {
    throw new D1QueryError(`network: ${e instanceof Error ? e.name : 'unknown'}`);
  }

  const data = (await res.json().catch(() => null)) as D1ApiResponse<T> | null;
  const first = data?.result?.[0];
  if (!res.ok || !data?.success || !first || first.success === false) {
    const code = data?.errors?.[0]?.code ?? res.status;
    throw new D1QueryError(`d1 error ${code}`);
  }
  return { rows: first.results ?? [], changes: first.meta?.changes ?? 0 };
}

/** ログ用。D1 のエラーはコードだけ、それ以外は種類名だけを返す。 */
export function d1ErrorLabel(e: unknown): string {
  if (e instanceof D1QueryError || e instanceof D1UnavailableError) return e.message;
  return e instanceof Error ? e.name : 'unknown';
}
