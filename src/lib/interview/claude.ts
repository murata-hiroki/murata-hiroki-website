/**
 * AIインタビュー用の Claude API 呼び出し（サーバー専用）。
 * Messages API に fetch で直接送る。構造化出力（output_config.format）で JSON を受け取る。
 *
 * 環境変数:
 *   ANTHROPIC_API_KEY   … 必須（無ければ AiUnavailableError）
 *   INTERVIEW_MODEL     … 省略時 claude-haiku-5-5
 *   INTERVIEW_FAKE_AI=1 … 開発用。API を呼ばず決まった JSON を返す（NODE_ENV=production では無効）
 */

const API_URL = 'https://api.anthropic.com/v1/messages';
const DEFAULT_MODEL = 'claude-haiku-5-5';
const TIMEOUT_MS = 25_000;

export class AiUnavailableError extends Error {}
export class AiFailedError extends Error {}

export function isFakeAi(): boolean {
  return process.env.INTERVIEW_FAKE_AI === '1' && process.env.NODE_ENV !== 'production';
}

/** キーが無く、偽モードでもなければ false（ルートは 503 を返す） */
export function aiConfigured(): boolean {
  return isFakeAi() || Boolean(process.env.ANTHROPIC_API_KEY);
}

type JsonSchema = Record<string, unknown>;

export async function callClaudeJson<T>(opts: {
  system: string;
  user: string;
  schema: JsonSchema;
  maxTokens?: number;
  fake: () => T;
}): Promise<T> {
  if (isFakeAi()) return opts.fake();

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new AiUnavailableError('ANTHROPIC_API_KEY is missing');

  let res: Response;
  try {
    res = await fetch(API_URL, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: process.env.INTERVIEW_MODEL || DEFAULT_MODEL,
        max_tokens: opts.maxTokens ?? 2048,
        system: opts.system,
        messages: [{ role: 'user', content: opts.user }],
        output_config: {
          effort: 'low',
          format: { type: 'json_schema', schema: opts.schema },
        },
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: 'no-store',
    });
  } catch (e) {
    throw new AiFailedError(`request failed: ${(e as Error).name}`);
  }

  if (!res.ok) {
    // 本文は利用者の入力を含みうるので出さない。ステータスだけ記録する
    throw new AiFailedError(`api status ${res.status}`);
  }

  const data = (await res.json().catch(() => null)) as {
    stop_reason?: string;
    content?: Array<{ type: string; text?: string }>;
  } | null;
  if (!data) throw new AiFailedError('invalid response body');
  if (data.stop_reason === 'refusal') throw new AiFailedError('refusal');
  if (data.stop_reason === 'max_tokens') throw new AiFailedError('max_tokens');

  const text = (data.content ?? [])
    .filter((b) => b.type === 'text' && typeof b.text === 'string')
    .map((b) => b.text)
    .join('');
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new AiFailedError('invalid json');
  }
}

/* ------------------------------------------------------------------ */
/* 出力フィルター: AIの質問に選挙・政党などの語が入ったら、安全な質問に差し替える */

const BANNED_WORDS = [
  '投票',
  '一票',
  '応援',
  '選挙',
  '支持',
  '政党',
  '与党',
  '野党',
  '自民',
  '自由民主党',
  '立憲',
  '公明',
  '維新',
  '共産党',
  '国民民主',
  'れいわ',
  '参政党',
  '社民党',
  '社会民主党',
  '日本保守党',
  'NHK党',
  'チームみらい',
];

const FALLBACK_QUESTIONS = [
  'それはどんな場面で起きることが多いですか？',
  'そのことで、どんなところがいちばん大変ですか？',
  'どんなことがあると助かりそうですか？',
  'ほかにも、困っていることはありますか？',
];

export function containsBannedWord(text: string): boolean {
  const s = text.normalize('NFKC');
  return BANNED_WORDS.some((w) => s.includes(w));
}

/** AIの質問を検査し、だめなら番号に応じた安全な質問を返す */
export function sanitizeQuestion(question: string, aiTurnIndex: number): string {
  const q = question.trim();
  if (!q || q.length > 120 || containsBannedWord(q)) {
    return FALLBACK_QUESTIONS[Math.min(Math.max(aiTurnIndex - 1, 0), FALLBACK_QUESTIONS.length - 1)];
  }
  return q;
}
