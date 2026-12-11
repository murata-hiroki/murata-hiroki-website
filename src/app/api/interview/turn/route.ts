import { NextResponse } from 'next/server';
import { LIMITS } from '@/lib/interview/config';
import {
  AiFailedError,
  AiUnavailableError,
  aiConfigured,
  callClaudeJson,
  sanitizeQuestion,
} from '@/lib/interview/claude';
import {
  MESSAGES,
  countAiTurns,
  jsonError,
  parseTranscript,
  rateLimit,
  readJsonBody,
} from '@/lib/interview/guard';
import { buildTurnSystemPrompt, renderTranscript } from '@/lib/interview/prompts';

export const maxDuration = 30;

const TURN_SCHEMA = {
  type: 'object',
  properties: {
    question: { type: 'string' },
    done: { type: 'boolean' },
  },
  required: ['question', 'done'],
  additionalProperties: false,
};

const FAKE_QUESTIONS = [
  'それはどんな場面で起きることが多いですか？',
  'どのくらいの頻度で、どんな影響がありますか？',
  'どんなことがあると助かりそうですか？',
  'ほかにも困っていることはありますか？',
];

/**
 * 次の質問を1つ返す。
 * body: { transcript: [{role:'ai'|'user', text}] }（AIの質問から始まり、利用者の発言で終わる）
 * 返り値: { ok: true, question: string, done: boolean }
 */
export async function POST(request: Request) {
  if (!rateLimit(request, 'turn')) return jsonError(429, 'rate_limited', MESSAGES.tooMany);

  const body = await readJsonBody(request);
  const transcript = body ? parseTranscript(body.transcript, 'user') : null;
  if (!transcript) return jsonError(400, 'bad_request', MESSAGES.badRequest);

  const aiTurns = countAiTurns(transcript);
  // 質問の上限に達していれば AI を呼ばずに終える
  if (aiTurns >= LIMITS.maxAiTurns) {
    return NextResponse.json({ ok: true, question: '', done: true });
  }

  if (!aiConfigured()) {
    console.error('[interview/turn] ANTHROPIC_API_KEY is missing');
    return jsonError(503, 'unavailable', MESSAGES.unavailable);
  }

  const nextIndex = aiTurns + 1; // これから出す質問の番号（1始まり）
  const user = `${renderTranscript(transcript)}

これまでにAIが出した質問は ${aiTurns} 個です（上限 ${LIMITS.maxAiTurns} 個）。次の質問は ${nextIndex} 個目です。${
    nextIndex >= LIMITS.maxAiTurns
      ? 'これが最後の質問です。まだうかがえていないことを1つだけ聞いてください。'
      : ''
  }`;

  try {
    const out = await callClaudeJson<{ question?: unknown; done?: unknown }>({
      system: buildTurnSystemPrompt(),
      user,
      schema: TURN_SCHEMA,
      maxTokens: 2048,
      fake: () => ({
        question: FAKE_QUESTIONS[(aiTurns - 1) % FAKE_QUESTIONS.length],
        done: aiTurns >= 4,
      }),
    });
    const done = out.done === true;
    const raw = typeof out.question === 'string' ? out.question : '';
    if (done) return NextResponse.json({ ok: true, question: '', done: true });
    const question = sanitizeQuestion(raw, nextIndex);
    return NextResponse.json({ ok: true, question, done: false });
  } catch (e) {
    if (e instanceof AiUnavailableError) {
      return jsonError(503, 'unavailable', MESSAGES.unavailable);
    }
    console.error('[interview/turn] ai call failed:', e instanceof AiFailedError ? e.message : 'unknown');
    return jsonError(502, 'ai_failed', MESSAGES.failed);
  }
}
