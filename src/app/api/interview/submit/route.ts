import { NextResponse } from 'next/server';
import {
  AGE_GROUPS,
  CATEGORIES,
  INTERVIEW_THEME,
  KIDS_AGES,
  LIMITS,
  RESIDENCES,
  SUBTOPICS,
} from '@/lib/interview/config';
import { AiFailedError, aiConfigured, callClaudeJson, isFakeAi } from '@/lib/interview/claude';
import {
  MESSAGES,
  jsonError,
  parseTranscript,
  rateLimit,
  readJsonBody,
} from '@/lib/interview/guard';
import { maskPii } from '@/lib/interview/pii';
import { buildMaskSystemPrompt, escapeTags } from '@/lib/interview/prompts';
import { D1QueryError, d1Configured, insertInterview, type InterviewRow } from '@/lib/interview/d1';

export const maxDuration = 30;

const MASK_SCHEMA = {
  type: 'object',
  properties: { masked_text: { type: 'string' } },
  required: ['masked_text'],
  additionalProperties: false,
};

function pickOne<T extends string>(list: readonly T[], v: unknown): T | null {
  return typeof v === 'string' && (list as readonly string[]).includes(v) ? (v as T) : null;
}

/**
 * 本人が確かめた声を保存する。
 * body: { consent: true, ageGroup?, kidsAge?, residence?, transcript（summary が返した伏せ済みのもの）,
 *         summary, summaryEdited, subtopic, category, piiMasked }
 * IP・ユーザーエージェント・LINE ID は保存しない。
 */
export async function POST(request: Request) {
  if (!rateLimit(request, 'submit')) return jsonError(429, 'rate_limited', MESSAGES.tooMany);

  const body = await readJsonBody(request);
  if (!body || body.consent !== true) return jsonError(400, 'bad_request', MESSAGES.badRequest);

  const transcript = parseTranscript(body.transcript, 'user', LIMITS.maskSlack);
  const subtopic = pickOne(SUBTOPICS, body.subtopic);
  const category = pickOne(CATEGORIES, body.category);
  const summaryIn = typeof body.summary === 'string' ? body.summary.trim() : '';
  if (!transcript || !subtopic || !category || !summaryIn || summaryIn.length > LIMITS.summaryMax) {
    return jsonError(400, 'bad_request', MESSAGES.badRequest);
  }

  const ageGroup = pickOne(AGE_GROUPS, body.ageGroup);
  const residence = pickOne(RESIDENCES, body.residence);
  const kidsAge = Array.isArray(body.kidsAge)
    ? [...new Set(body.kidsAge.filter((k): k is string => pickOne(KIDS_AGES, k) !== null))]
    : [];

  // 本人がまとめを直したときは、人名などが入っていないか AI でもう一度伏せる（失敗したら正規表現だけ）
  let summary = summaryIn;
  let piiMasked = body.piiMasked === true;
  if (body.summaryEdited === true && aiConfigured() && rateLimit(request, 'mask')) {
    try {
      const out = await callClaudeJson<{ masked_text?: unknown }>({
        system: buildMaskSystemPrompt(),
        user: `<text>${escapeTags(summaryIn)}</text>`,
        schema: MASK_SCHEMA,
        maxTokens: 2048,
        fake: () => ({ masked_text: summaryIn }),
      });
      if (typeof out.masked_text === 'string' && out.masked_text.trim()) {
        const masked = out.masked_text.trim().slice(0, LIMITS.summaryMax + LIMITS.maskSlack);
        if (masked !== summaryIn) piiMasked = true;
        summary = masked;
      }
    } catch (e) {
      console.error(
        '[interview/submit] mask call failed:',
        e instanceof AiFailedError ? e.message : 'unknown',
      );
    }
  }

  // 正規表現の安全網（まとめ・やりとりの両方）
  const s = maskPii(summary);
  if (s.changed) piiMasked = true;
  const maskedTranscript = transcript.map((t) => {
    const m = maskPii(t.text);
    if (m.changed) piiMasked = true;
    return { role: t.role, text: m.text };
  });

  const row: InterviewRow = {
    theme: INTERVIEW_THEME.title,
    age_group: ageGroup,
    kids_age: kidsAge.length > 0 ? kidsAge : null,
    residence,
    transcript: maskedTranscript,
    summary: s.text,
    subtopic,
    category,
    pii_masked: piiMasked,
    consent_public: true,
  };

  // 開発用の偽モードでは DB に書かず、保存するはずの行を返す（NODE_ENV=production では無効）
  if (isFakeAi()) return NextResponse.json({ ok: true, fake: true, row });

  if (!d1Configured()) {
    console.error('[interview/submit] D1 env vars are missing');
    return jsonError(503, 'unavailable', MESSAGES.saveFailed);
  }

  try {
    await insertInterview(row);
  } catch (e) {
    console.error('[interview/submit] insert failed:', e instanceof D1QueryError ? e.message : 'unknown');
    return jsonError(500, 'save_failed', MESSAGES.saveFailed);
  }

  return NextResponse.json({ ok: true });
}
