import { NextResponse } from 'next/server';
import { d1DatabaseId, d1ErrorLabel, d1Query } from '@/lib/d1';

/** フォームで選べるカテゴリの許可リスト（page.tsx と一致させること） */
const ALLOWED_CATEGORIES = [
  '子育て・教育',
  '学校のこと',
  '道路・交通',
  '公園・施設',
  '防災・防犯',
  '市役所の手続き',
  'その他',
] as const;

const MESSAGE_MAX = 2000;
const SHORT_MAX = 100;

const INSERT_SQL =
  'INSERT INTO site_voices (id, created_at, line_user_id, display_name, categories, area, message, ' +
  'wants_reply, contact_name, contact, source) ' +
  "VALUES (?, ?, NULLIF(?, ''), NULLIF(?, ''), ?, NULLIF(?, ''), NULLIF(?, ''), CAST(? AS INTEGER), " +
  "NULLIF(?, ''), NULLIF(?, ''), ?)";

type Payload = {
  idToken?: unknown;
  profile?: { userId?: unknown; displayName?: unknown } | null;
  categories?: unknown;
  area?: unknown;
  message?: unknown;
  wantsReply?: unknown;
  contactName?: unknown;
  contact?: unknown;
};

function clampString(value: unknown, max: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, max);
}

/**
 * LINE の ID トークンを検証し、なりすましでない userId（sub）を返す。
 * idToken が無い・検証に失敗した場合は null（匿名の声として受理）。
 */
async function verifyLineUser(idToken: unknown): Promise<string | null> {
  if (typeof idToken !== 'string' || !idToken) return null;

  const channelId = process.env.LINE_LOGIN_CHANNEL_ID;
  if (!channelId) return null;

  try {
    const res = await fetch('https://api.line.me/oauth2/v2.1/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ id_token: idToken, client_id: channelId }),
    });

    if (!res.ok) return null;
    const data = (await res.json()) as { sub?: string };
    return typeof data.sub === 'string' ? data.sub : null;
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  let body: Payload;
  try {
    body = (await request.json()) as Payload;
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  // カテゴリは配列で1件以上、かつ許可リスト内であること
  const categories = Array.isArray(body.categories)
    ? body.categories.filter(
        (c): c is string =>
          typeof c === 'string' &&
          (ALLOWED_CATEGORIES as readonly string[]).includes(c),
      )
    : [];

  if (categories.length === 0) {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  const message = clampString(body.message, MESSAGE_MAX);
  const area = clampString(body.area, SHORT_MAX);
  const wantsReply = body.wantsReply === true;
  const contactName = wantsReply ? clampString(body.contactName, SHORT_MAX) : '';
  const contact = wantsReply ? clampString(body.contact, SHORT_MAX) : '';

  // 本人確認。検証できれば信頼できる userId を採用、無理なら匿名。
  // クライアント申告の profile.userId は信頼しない（なりすまし防止）。
  const lineUserId = await verifyLineUser(body.idToken);

  const displayName = clampString(body.profile?.displayName, SHORT_MAX);

  // TODO: 同一 userId からの連投を軽く弾く簡易レート制限（必要になれば追加）

  let databaseId: string;
  try {
    databaseId = d1DatabaseId('main');
  } catch {
    console.error('[koe] D1 env vars are missing');
    return NextResponse.json({ ok: false }, { status: 500 });
  }

  // 保存先: D1 koe-live の site_voices（d1/migrations/0001_site_voices.sql）。
  // 空文字は NULLIF で NULL にする（D1 の HTTP API はパラメータを文字列で渡すため）。
  try {
    await d1Query(databaseId, INSERT_SQL, [
      crypto.randomUUID(),
      new Date().toISOString(),
      lineUserId ?? '',
      displayName,
      JSON.stringify(categories),
      area,
      message,
      wantsReply ? '1' : '0',
      contactName,
      contact,
      'liff-koe',
    ]);
  } catch (e) {
    console.error('[koe] insert failed:', d1ErrorLabel(e));
    return NextResponse.json({ ok: false }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
