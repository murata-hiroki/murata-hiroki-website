import { NextResponse } from 'next/server';
import { d1DatabaseId, d1ErrorLabel, d1Query } from '@/lib/d1';

/** フォームで選べる年代の許可リスト（page.tsx と一致させること） */
const ALLOWED_AGE_GROUPS = [
  '10代',
  '20代',
  '30代',
  '40代',
  '50代',
  '60代',
  '70代以上',
] as const;

const MESSAGE_MAX = 2000;
const ADDRESS_MAX = 200;
const EMAIL_MAX = 200;
const SHORT_MAX = 100;
const PHONE_MAX = 20;
const POSTAL_MAX = 8;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const INSERT_SQL =
  'INSERT INTO supporters (id, created_at, name, name_kana, postal_code, address, email, phone, ' +
  'age_group, occupation, message, agreed, source) ' +
  "VALUES (?, ?, ?, NULLIF(?, ''), NULLIF(?, ''), NULLIF(?, ''), NULLIF(?, ''), NULLIF(?, ''), " +
  "NULLIF(?, ''), NULLIF(?, ''), NULLIF(?, ''), CAST(? AS INTEGER), ?)";

type Payload = {
  name?: unknown;
  nameKana?: unknown;
  postalCode?: unknown;
  address?: unknown;
  email?: unknown;
  phone?: unknown;
  ageGroup?: unknown;
  occupation?: unknown;
  message?: unknown;
  agreed?: unknown;
  website?: unknown; // ハニーポット
};

function clampString(value: unknown, max: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, max);
}

export async function POST(request: Request) {
  let body: Payload;
  try {
    body = (await request.json()) as Payload;
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  // ハニーポットに入力があれば bot とみなし、成功を装って黙って捨てる。
  if (clampString(body.website, SHORT_MAX) !== '') {
    return NextResponse.json({ ok: true });
  }

  const name = clampString(body.name, SHORT_MAX);
  const nameKana = clampString(body.nameKana, SHORT_MAX);
  const postalCode = clampString(body.postalCode, POSTAL_MAX);
  const address = clampString(body.address, ADDRESS_MAX);
  const email = clampString(body.email, EMAIL_MAX);
  const phone = clampString(body.phone, PHONE_MAX);
  const occupation = clampString(body.occupation, SHORT_MAX);
  const message = clampString(body.message, MESSAGE_MAX);
  const agreed = body.agreed === true;

  // 年代は許可リスト内のみ採用（未選択・不正値は空に）
  const ageGroup =
    typeof body.ageGroup === 'string' &&
    (ALLOWED_AGE_GROUPS as readonly string[]).includes(body.ageGroup)
      ? body.ageGroup
      : '';

  // 必須: 氏名・同意・連絡先（メール または 電話）
  if (!name || !agreed) {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  if (!email && !phone) {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  if (email && !EMAIL_RE.test(email)) {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  let databaseId: string;
  try {
    // 名簿は声のデータとは別の D1（CF_D1_SUPPORTERS_DATABASE_ID）に入れる。
    databaseId = d1DatabaseId('supporters');
  } catch {
    console.error('[koenkai] D1 env vars are missing');
    return NextResponse.json({ ok: false }, { status: 500 });
  }

  // 保存先: 名簿用 D1 の supporters（d1/migrations/0002_supporters.sql）。
  try {
    await d1Query(databaseId, INSERT_SQL, [
      crypto.randomUUID(),
      new Date().toISOString(),
      name,
      nameKana,
      postalCode,
      address,
      email,
      phone,
      ageGroup,
      occupation,
      message,
      agreed ? '1' : '0',
      'web-koenkai',
    ]);
  } catch (e) {
    console.error('[koenkai] insert failed:', d1ErrorLabel(e));
    return NextResponse.json({ ok: false }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
