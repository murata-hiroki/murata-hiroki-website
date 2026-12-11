import { NextResponse } from 'next/server';
import { d1DatabaseId, d1ErrorLabel, d1Query } from '@/lib/d1';

// Basic 認証は middleware.ts で担保済み（matcher: /api/admin/*）。

export const dynamic = 'force-dynamic';

const FILTERS = ['pending', 'contactable', 'all', 'replied', 'closed'] as const;
type Filter = (typeof FILTERS)[number];

type VoiceRow = {
  id: string;
  created_at: string;
  display_name: string | null;
  contact_name: string | null;
  contact: string | null;
  area: string | null;
  categories: string | null;
  message: string | null;
  wants_reply: number;
  status: string;
  replied_at: string | null;
  reply_text: string | null;
  can_reply: number;
};

// WHERE は固定の文字列だけで組み立てる（利用者の入力を SQL に入れない）。
const WHERE: Record<Filter, string> = {
  pending: "WHERE wants_reply = 1 AND status = 'new' ",
  // 返信希望に限らず、LINEで届く（line_user_id あり）＆未対応の声すべて。
  contactable: "WHERE status = 'new' AND line_user_id IS NOT NULL ",
  replied: "WHERE status = 'replied' ",
  closed: "WHERE status = 'closed' ",
  all: '',
};

function buildListSql(filter: Filter): string {
  return (
    'SELECT id, created_at, display_name, contact_name, contact, area, categories, message, ' +
    'wants_reply, status, replied_at, reply_text, (line_user_id IS NOT NULL) AS can_reply ' +
    'FROM site_voices ' +
    WHERE[filter] +
    'ORDER BY created_at DESC LIMIT 100'
  );
}

/** categories は JSON 配列の文字列で入っている。壊れていれば null（Supabase の text[] と同じ形で返す）。 */
function parseCategories(raw: string | null): string[] | null {
  if (raw == null) return null;
  try {
    const v: unknown = JSON.parse(raw);
    return Array.isArray(v) ? v.filter((c): c is string => typeof c === 'string') : null;
  } catch {
    return null;
  }
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const raw = searchParams.get('filter');
  const filter: Filter = (FILTERS as readonly string[]).includes(raw ?? '')
    ? (raw as Filter)
    : 'pending';

  let databaseId: string;
  try {
    databaseId = d1DatabaseId('main');
  } catch {
    console.error('[admin/voices] D1 env vars are missing');
    return NextResponse.json({ ok: false }, { status: 500 });
  }

  let rows: VoiceRow[];
  try {
    ({ rows } = await d1Query<VoiceRow>(databaseId, buildListSql(filter)));
  } catch (e) {
    console.error('[admin/voices] select failed:', d1ErrorLabel(e));
    return NextResponse.json({ ok: false }, { status: 500 });
  }

  // line_user_id は生で返さない。返信可否(canReply)だけに変換する（プライバシー）。
  // SQL の段階で line_user_id IS NOT NULL に変えているので、userId はサーバーにも読み出さない。
  const voices = rows.map(({ can_reply, categories, wants_reply, ...rest }) => ({
    ...rest,
    categories: parseCategories(categories),
    wants_reply: Number(wants_reply) === 1,
    canReply: Number(can_reply) === 1,
  }));

  return NextResponse.json({ ok: true, voices });
}
