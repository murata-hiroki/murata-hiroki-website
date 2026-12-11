import { NextResponse } from 'next/server';
import { d1DatabaseId, d1ErrorLabel, d1Query } from '@/lib/d1';

// Basic 認証は middleware.ts で担保済み（matcher: /api/admin/*）。
// 返信せず「対応済み(closed)」にするための更新。

type Payload = { status?: unknown };
const ALLOWED_STATUS = ['new', 'closed'] as const;

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!id) return NextResponse.json({ ok: false }, { status: 400 });

  let body: Payload;
  try {
    body = (await request.json()) as Payload;
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  const status = typeof body.status === 'string' ? body.status : '';
  if (!(ALLOWED_STATUS as readonly string[]).includes(status)) {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  let databaseId: string;
  try {
    databaseId = d1DatabaseId('main');
  } catch {
    console.error('[admin/voices/:id] D1 env vars are missing');
    return NextResponse.json({ ok: false }, { status: 500 });
  }

  // Supabase の .update().eq() と同じく、該当行が無くてもエラーにはしない（ok を返す）。
  try {
    await d1Query(databaseId, 'UPDATE site_voices SET status = ? WHERE id = ?', [status, id]);
  } catch (e) {
    console.error('[admin/voices/:id] update failed:', d1ErrorLabel(e));
    return NextResponse.json({ ok: false }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
