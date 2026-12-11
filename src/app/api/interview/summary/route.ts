import { NextResponse } from 'next/server';
import {
  CATEGORIES,
  LIMITS,
  SUBTOPICS,
  type Category,
  type Subtopic,
  type TranscriptItem,
} from '@/lib/interview/config';
import {
  AiFailedError,
  AiUnavailableError,
  aiConfigured,
  callClaudeJson,
} from '@/lib/interview/claude';
import {
  MESSAGES,
  jsonError,
  parseTranscript,
  rateLimit,
  readJsonBody,
} from '@/lib/interview/guard';
import { maskPii } from '@/lib/interview/pii';
import { buildSummarySystemPrompt, renderTranscript } from '@/lib/interview/prompts';

export const maxDuration = 30;

const SUMMARY_SCHEMA = {
  type: 'object',
  properties: {
    summary: { type: 'string' },
    subtopic: { type: 'string', enum: [...SUBTOPICS] },
    category: { type: 'string', enum: [...CATEGORIES] },
    masked_user_texts: { type: 'array', items: { type: 'string' } },
  },
  required: ['summary', 'subtopic', 'category', 'masked_user_texts'],
  additionalProperties: false,
};

type SummaryOut = {
  summary?: unknown;
  subtopic?: unknown;
  category?: unknown;
  masked_user_texts?: unknown;
};

/**
 * やりとりをまとめ、分類し、個人情報を伏せる。
 * body: { transcript }（利用者の発言で終わる）
 * 返り値: { ok, summary, subtopic, category, maskedTranscript, piiMasked }
 * maskedTranscript は保存用。クライアントは送信時にこれをそのまま返す（サーバーはもう一度伏せる）。
 */
export async function POST(request: Request) {
  if (!rateLimit(request, 'summary')) return jsonError(429, 'rate_limited', MESSAGES.tooMany);

  const body = await readJsonBody(request);
  const transcript = body ? parseTranscript(body.transcript, 'user') : null;
  if (!transcript) return jsonError(400, 'bad_request', MESSAGES.badRequest);

  if (!aiConfigured()) {
    console.error('[interview/summary] ANTHROPIC_API_KEY is missing');
    return jsonError(503, 'unavailable', MESSAGES.unavailable);
  }

  const userTexts = transcript.filter((t) => t.role === 'user').map((t) => t.text);

  let out: SummaryOut;
  try {
    out = await callClaudeJson<SummaryOut>({
      system: buildSummarySystemPrompt(),
      user: `${renderTranscript(transcript)}\n\n利用者の発言は ${userTexts.length} 個です。`,
      schema: SUMMARY_SCHEMA,
      maxTokens: 4096,
      fake: () => ({
        summary: `（テスト用のまとめ）${userTexts[0].slice(0, 60)}`,
        subtopic: 'その他',
        category: userTexts.some((t) => t.includes('いじめ'))
          ? 'individual_consultation'
          : 'theme_voice',
        masked_user_texts: userTexts,
      }),
    });
  } catch (e) {
    if (e instanceof AiUnavailableError) {
      return jsonError(503, 'unavailable', MESSAGES.unavailable);
    }
    console.error(
      '[interview/summary] ai call failed:',
      e instanceof AiFailedError ? e.message : 'unknown',
    );
    return jsonError(502, 'ai_failed', MESSAGES.failed);
  }

  const summaryRaw = typeof out.summary === 'string' ? out.summary.trim() : '';
  const subtopic = (SUBTOPICS as readonly string[]).includes(out.subtopic as string)
    ? (out.subtopic as Subtopic)
    : 'その他';
  const category = (CATEGORIES as readonly string[]).includes(out.category as string)
    ? (out.category as Category)
    : 'theme_voice';
  if (!summaryRaw) return jsonError(502, 'ai_failed', MESSAGES.failed);

  // AIが伏せた利用者の発言。数が合わなければ AI の結果は使わず、正規表現だけで伏せる
  const aiMasked =
    Array.isArray(out.masked_user_texts) &&
    out.masked_user_texts.length === userTexts.length &&
    out.masked_user_texts.every((t) => typeof t === 'string' && t.trim())
      ? (out.masked_user_texts as string[])
      : null;

  let piiMasked = false;
  let u = 0;
  const maskedTranscript: TranscriptItem[] = transcript.map((item) => {
    let text = item.text;
    if (item.role === 'user') {
      const fromAi = aiMasked ? aiMasked[u].trim().slice(0, LIMITS.userMessageMax + LIMITS.maskSlack) : null;
      if (fromAi !== null && fromAi !== text) piiMasked = true;
      text = fromAi ?? text;
      u += 1;
    }
    const m = maskPii(text);
    if (m.changed) piiMasked = true;
    return { role: item.role, text: m.text };
  });

  const summaryMasked = maskPii(summaryRaw.slice(0, LIMITS.summaryMax));

  return NextResponse.json({
    ok: true,
    summary: summaryMasked.text,
    subtopic,
    category,
    maskedTranscript,
    piiMasked: piiMasked || summaryMasked.changed,
  });
}
