import { NextResponse } from 'next/server';
import { d1DatabaseId, d1ErrorLabel, d1Query } from '@/lib/d1';
import { composeReply } from '@/lib/composeReply';

// Basic 認証は middleware.ts で担保済み（matcher: /api/reply）。

const REPLY_MAX = 1000;

type Payload = { id?: unknown; text?: unknown };

export async function POST(request: Request) {
  let body: Payload;
  try {
    body = (await request.json()) as Payload;
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  const id = typeof body.id === 'string' ? body.id.trim() : '';
  const text =
    typeof body.text === 'string' ? body.text.trim().slice(0, REPLY_MAX) : '';

  if (!id) return NextResponse.json({ ok: false }, { status: 400 });
  if (!text) return NextResponse.json({ ok: false }, { status: 400 });

  const token = process.env.LINE_MESSAGING_CHANNEL_ACCESS_TOKEN;
  if (!token) {
    console.error('[reply] LINE_MESSAGING_CHANNEL_ACCESS_TOKEN is missing');
    return NextResponse.json({ ok: false }, { status: 500 });
  }

  let databaseId: string;
  try {
    databaseId = d1DatabaseId('main');
  } catch {
    console.error('[reply] D1 env vars are missing');
    return NextResponse.json({ ok: false }, { status: 500 });
  }

  // 任意の userId 宛に送れる作りにしない。必ず voices 行の id から line_user_id を引く。
  // message も取得し、返信文面に「何への返事か」を引用して同梱する。
  // Supabase の .single() と同じく、取得エラー・0件はどちらも 404。
  type ReplyTarget = { id: string; line_user_id: string | null; message: string | null };
  let voice: ReplyTarget | undefined;
  try {
    const { rows } = await d1Query<ReplyTarget>(
      databaseId,
      'SELECT id, line_user_id, message FROM site_voices WHERE id = ? LIMIT 2',
      [id],
    );
    voice = rows.length === 1 ? rows[0] : undefined;
  } catch (e) {
    console.error('[reply] select failed:', d1ErrorLabel(e));
  }
  if (!voice) {
    return NextResponse.json({ ok: false }, { status: 404 });
  }

  const to = voice.line_user_id;
  if (!to) {
    // 匿名の声は返信不可
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  // 受け手のトークには相談内容が残らないため、元の声を引用した文面にして送る。
  const outgoing = composeReply(voice.message, text);

  // LINE Messaging API push 送信。
  // ※ push は無料プランの月間通数（200通/月）を1通消費する。
  let lineRes: Response;
  try {
    lineRes = await fetch('https://api.line.me/v2/bot/message/push', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        to,
        messages: [{ type: 'text', text: outgoing }],
      }),
    });
  } catch (e) {
    console.error('[reply] LINE push fetch failed:', e);
    return NextResponse.json({ ok: false, error: 'send failed' }, { status: 502 });
  }

  if (!lineRes.ok) {
    // エラー詳細はサーバーログのみ。クライアントには汎用メッセージ。
    const detail = await lineRes.text().catch(() => '');
    console.error('[reply] LINE push error:', lineRes.status, detail);
    // status は更新しない（未送信のまま残す）。
    return NextResponse.json({ ok: false, error: 'send failed' }, { status: 502 });
  }

  // 送信成功 → 返信済みに更新。
  try {
    await d1Query(
      databaseId,
      "UPDATE site_voices SET status = 'replied', replied_at = ?, reply_text = ? WHERE id = ?",
      [new Date().toISOString(), text, id],
    );
  } catch (e) {
    // 送信は成功している。更新失敗はログに残しつつ ok を返す（二重送信を避けるため）。
    console.error('[reply] sent but status update failed:', d1ErrorLabel(e));
  }

  return NextResponse.json({ ok: true });
}
