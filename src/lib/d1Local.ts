/**
 * 開発専用: d1Query の代わりにローカルの SQLite（node:sqlite）へ読み書きする。
 * src/lib/d1.ts から NODE_ENV !== 'production' かつ D1_LOCAL_SQLITE_DIR があるときだけ呼ばれる。
 * テーブルは d1/migrations/*.sql を自分で流して作っておく。
 */
import path from 'node:path';
import type { D1Result } from './d1';
import { D1QueryError } from './d1';

type Db = {
  prepare(sql: string): {
    all(...p: string[]): unknown[];
    run(...p: string[]): { changes: number | bigint };
  };
};

const dbs = new Map<string, Db>();

export async function localQuery<T>(
  dir: string,
  databaseId: string,
  sql: string,
  params: string[],
): Promise<D1Result<T>> {
  if (process.env.NODE_ENV === 'production') throw new D1QueryError('d1 local disabled');
  if (!/^[A-Za-z0-9_-]+$/.test(databaseId)) throw new D1QueryError('d1 local bad id');
  let db = dbs.get(databaseId);
  if (!db) {
    // バンドラに解決させないよう、実行時に組み込みモジュールとして取る（Node 22.5+）。
    const sqlite = process.getBuiltinModule('node:sqlite') as
      | { DatabaseSync: new (file: string) => Db }
      | undefined;
    if (!sqlite) throw new D1QueryError('d1 local needs node:sqlite');
    db = new sqlite.DatabaseSync(path.join(dir, `${databaseId}.sqlite`));
    dbs.set(databaseId, db);
  }
  try {
    const stmt = db.prepare(sql);
    if (/^\s*(SELECT|WITH)\b/i.test(sql) || /\bRETURNING\b/i.test(sql)) {
      return { rows: stmt.all(...params) as T[], changes: 0 };
    }
    const r = stmt.run(...params);
    return { rows: [], changes: Number(r.changes) };
  } catch (e) {
    throw new D1QueryError(`d1 local error ${e instanceof Error ? e.name : 'unknown'}`);
  }
}
