/**
 * AIインタビュー API の入口チェック（サーバー専用）。
 * サーバーは状態を持たないので、やりとりの長さ・回数は毎回ここで検証し直す。
 */

import { createHash } from 'node:crypto';
import { NextResponse } from 'next/server';
import { LIMITS, type TranscriptItem } from './config';

export function jsonError(status: number, error: string, message: string) {
  return NextResponse.json({ ok: false, error, message }, { status });
}

export const MESSAGES = {
  badRequest: '送信内容を確認できませんでした。ページを読み込み直して、もう一度お試しください。',
  tooMany: '短い時間にたくさんの送信がありました。少し時間をおいてから、もう一度お試しください。',
  unavailable: 'ただいまAIインタビューを利用できません。時間をおいて、もう一度お試しください。',
  failed: 'うまく聞き取れませんでした。もう一度お試しください。',
  saveFailed: '送信に失敗しました。少し時間をおいて、もう一度お試しください。',
} as const;

/** 本文を読み、空・大きすぎ・JSON でないものは null */
export async function readJsonBody(request: Request): Promise<Record<string, unknown> | null> {
  const declared = Number(request.headers.get('content-length') ?? '0');
  if (declared > LIMITS.bodyMaxBytes) return null;
  let raw: string;
  try {
    raw = await request.text();
  } catch {
    return null;
  }
  if (!raw || new TextEncoder().encode(raw).length > LIMITS.bodyMaxBytes) return null;
  try {
    const v = JSON.parse(raw) as unknown;
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/**
 * やりとりを検証する。
 * - AIの質問から始まり、AI→利用者→AI… と交互
 * - 利用者の発言は空でなく、1回 400 字以内、合計 2000 字以内
 * - AIの質問は 5 個まで
 * endsWith を指定すると最後の発言者も確かめる。
 * slack は伏せ字（[人名] など）で文字数が増えた保存用のやりとりを受けるときの余裕（字）。
 */
export function parseTranscript(
  value: unknown,
  endsWith?: 'ai' | 'user',
  slack = 0,
): TranscriptItem[] | null {
  if (!Array.isArray(value) || value.length === 0) return null;
  if (value.length > LIMITS.maxAiTurns * 2) return null;

  const items: TranscriptItem[] = [];
  let userTotal = 0;
  for (let i = 0; i < value.length; i++) {
    const v = value[i] as { role?: unknown; text?: unknown } | null;
    if (!v || typeof v !== 'object') return null;
    const expected = i % 2 === 0 ? 'ai' : 'user';
    if (v.role !== expected || typeof v.text !== 'string') return null;
    const text = v.text.trim();
    if (!text) return null;
    if (expected === 'user') {
      if (text.length > LIMITS.userMessageMax + slack) return null;
      userTotal += text.length;
    } else if (text.length > LIMITS.aiMessageMax + slack) {
      return null;
    }
    items.push({ role: expected, text });
  }
  if (userTotal > LIMITS.userTotalMax + slack * LIMITS.maxAiTurns) return null;
  if (endsWith && items[items.length - 1].role !== endsWith) return null;
  return items;
}

export function countAiTurns(items: ReadonlyArray<TranscriptItem>): number {
  return items.filter((it) => it.role === 'ai').length;
}

/* ------------------------------------------------------------------ */
/* 簡易レート制限（ベストエフォート）
 * サーバーレスのインスタンスごとのメモリにだけ持つ。IP はハッシュにして保存せず、
 * 時間が過ぎたら消える。DB・ログには書かない。 */

type Bucket = { count: number; resetAt: number };
const buckets = new Map<string, Bucket>();
const WINDOW_MS = 10 * 60 * 1000;

export const RATE = {
  turn: 30,
  summary: 8,
  mask: 8,
  submit: 6,
} as const;

function clientKey(request: Request): string {
  const fwd = request.headers.get('x-forwarded-for') ?? '';
  const ip = fwd.split(',')[0]?.trim() || request.headers.get('x-real-ip') || 'unknown';
  return createHash('sha256').update(ip).digest('base64url').slice(0, 16);
}

/** 上限を超えたら false */
export function rateLimit(request: Request, scope: keyof typeof RATE): boolean {
  const now = Date.now();
  if (buckets.size > 5000) {
    for (const [k, b] of buckets) if (b.resetAt <= now) buckets.delete(k);
    if (buckets.size > 5000) buckets.clear();
  }
  const key = `${scope}:${clientKey(request)}`;
  const b = buckets.get(key);
  if (!b || b.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return true;
  }
  b.count += 1;
  return b.count <= RATE[scope];
}
