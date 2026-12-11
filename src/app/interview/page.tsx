'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import {
  AGE_GROUPS,
  INTERVIEW_THEME,
  KIDS_AGES,
  LIMITS,
  LINE_URL,
  PRIVACY_URL,
  RESIDENCES,
  type Category,
  type TranscriptItem,
} from '@/lib/interview/config';
import styles from './interview.module.css';

type Stage = 'consent' | 'chat' | 'summarizing' | 'confirm' | 'sending' | 'done';

type SummaryResult = {
  summary: string;
  subtopic: string;
  category: Category;
  maskedTranscript: TranscriptItem[];
  piiMasked: boolean;
};

type ApiError = { message?: string };

const GENERIC_ERROR = '通信がうまくいきませんでした。電波の良いところで、もう一度お試しください。';
const EXCLUSIVE_KIDS = ['子どもはいない', '答えない'];

async function postJson<T>(url: string, body: unknown): Promise<{ ok: true; data: T } | { ok: false; message: string }> {
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = (await res.json().catch(() => null)) as (T & ApiError & { ok?: boolean }) | null;
    if (res.ok && data?.ok) return { ok: true, data };
    return { ok: false, message: data?.message || GENERIC_ERROR };
  } catch {
    return { ok: false, message: GENERIC_ERROR };
  }
}

export default function InterviewPage() {
  const [stage, setStage] = useState<Stage>('consent');

  // 同意画面
  const [agreed, setAgreed] = useState(false);
  const [ageGroup, setAgeGroup] = useState<string | null>(null);
  const [kidsAge, setKidsAge] = useState<string[]>([]);
  const [residence, setResidence] = useState<string | null>(null);

  // 聞き取り
  const [transcript, setTranscript] = useState<TranscriptItem[]>([
    { role: 'ai', text: INTERVIEW_THEME.openingQuestion },
  ]);
  const [draft, setDraft] = useState('');
  const [thinking, setThinking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // まとめの確認
  const [result, setResult] = useState<SummaryResult | null>(null);
  const [summary, setSummary] = useState('');
  const [editing, setEditing] = useState(false);

  const logEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  const userCount = transcript.filter((t) => t.role === 'user').length;
  const aiCount = transcript.filter((t) => t.role === 'ai').length;

  useEffect(() => {
    if (stage !== 'chat') return;
    logEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    if (!thinking) inputRef.current?.focus({ preventScroll: true });
  }, [transcript, thinking, stage]);

  // 送信中・まとめ中は前の画面のまま扱う
  const screen = stage === 'summarizing' ? 'chat' : stage === 'sending' ? 'confirm' : stage;
  useEffect(() => {
    // 確認・サンクス画面に切り替わったら見出しへフォーカス（読み上げ・スクロール位置のため）。
    // 聞き取り画面では入力欄にフォーカスする（上の effect）
    if (screen === 'consent' || screen === 'chat') return;
    window.scrollTo({ top: 0 });
    headingRef.current?.focus({ preventScroll: true });
  }, [screen]);

  const toggleKids = (k: string) => {
    setKidsAge((prev) => {
      if (prev.includes(k)) return prev.filter((x) => x !== k);
      if (EXCLUSIVE_KIDS.includes(k)) return [k];
      return [...prev.filter((x) => !EXCLUSIVE_KIDS.includes(x)), k];
    });
  };

  const summarize = async (items: TranscriptItem[]) => {
    // 答えていない最後の質問は外す
    const trimmed = items[items.length - 1]?.role === 'ai' ? items.slice(0, -1) : items;
    if (!trimmed.some((t) => t.role === 'user')) return;
    setStage('summarizing');
    setError(null);
    const r = await postJson<SummaryResult>('/api/interview/summary', { transcript: trimmed });
    if (!r.ok) {
      setError(r.message);
      setStage('chat');
      return;
    }
    setResult(r.data);
    setSummary(r.data.summary);
    setEditing(false);
    setStage('confirm');
  };

  const send = async () => {
    const text = draft.trim();
    if (!text || thinking || text.length > LIMITS.userMessageMax) return;
    const next: TranscriptItem[] = [...transcript, { role: 'user', text }];
    setTranscript(next);
    setDraft('');
    setError(null);

    if (aiCount >= LIMITS.maxAiTurns) {
      await summarize(next);
      return;
    }

    setThinking(true);
    const r = await postJson<{ question: string; done: boolean }>('/api/interview/turn', {
      transcript: next,
    });
    setThinking(false);
    if (!r.ok) {
      // 送れなかった発言は入力欄に戻す
      setTranscript(transcript);
      setDraft(text);
      setError(r.message);
      return;
    }
    if (r.data.done || !r.data.question) {
      await summarize(next);
      return;
    }
    setTranscript([...next, { role: 'ai', text: r.data.question }]);
  };

  const submit = async () => {
    if (!result) return;
    const text = summary.trim();
    if (!text || text.length > LIMITS.summaryMax) return;
    setStage('sending');
    setError(null);
    const r = await postJson<{ ok: true }>('/api/interview/submit', {
      consent: agreed,
      ageGroup,
      kidsAge,
      residence,
      transcript: result.maskedTranscript,
      summary: text,
      summaryEdited: text !== result.summary,
      subtopic: result.subtopic,
      category: result.category,
      piiMasked: result.piiMasked,
    });
    if (!r.ok) {
      setError(r.message);
      setStage('confirm');
      return;
    }
    setStage('done');
  };

  /* ---------------- サンクス ---------------- */
  if (stage === 'done') {
    return (
      <main className="koe-thanks">
        <div className="koe-thanks-mark" aria-hidden="true">
          <svg viewBox="0 0 52 52" width="52" height="52">
            <circle cx="26" cy="26" r="24" fill="none" stroke="currentColor" strokeWidth="2.5" />
            <path d="M16 27l7 7 14-15" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
        <h1 className={`koe-thanks-title ${styles.focusTarget}`} ref={headingRef} tabIndex={-1} aria-live="polite">
          ありがとうございます。
          <br />
          たしかに、受け取りました。
        </h1>
        <p className="koe-thanks-sub">
          いただいた声は、議会での質問や政策を考える材料にします。
        </p>
        <Link href="/" className="koe-back">
          ホームに戻る
        </Link>
      </main>
    );
  }

  /* ---------------- 同意画面 ---------------- */
  if (stage === 'consent') {
    return (
      <main className="koe">
        <div className="koe-inner">
          <header className="koe-head">
            <p className="koe-eyebrow">
              <span className="dot" aria-hidden="true" />
              AIインタビュー
            </p>
            <h1 className={`koe-title ${styles.focusTarget}`} ref={headingRef} tabIndex={-1}>
              {INTERVIEW_THEME.title}、
              <br />
              <span className="accent">聞かせてください。</span>
            </h1>
            <p className="koe-sub">
              松原市議会議員の村田ひろきです。AIが質問しながら、お話をうかがいます（質問は5つまで・3分ほど）。テーマ以外のことでも大丈夫です。
            </p>
          </header>

          <section className="koe-card" aria-labelledby="iv-before">
            <h2 className="koe-label" id="iv-before">
              はじめる前に
            </h2>
            <ul className={styles.points}>
              <li>名前や連絡先は聞きません。</li>
              <li>
                聞き取りはAIが行います。入力した内容は、Anthropic社のAI「Claude」に送信されます。
              </li>
              <li>
                いただいた声は、個人が分からない形にして、集計・分析した結果を公開します。
              </li>
              <li>
                <strong>名前・住所・学校名・勤め先などの個人情報は書かないでください。</strong>
              </li>
              <li>
                個別のご相談は、
                <a href={LINE_URL} target="_blank" rel="noopener noreferrer" className={styles.link}>
                  公式LINE
                </a>
                へお寄せください。
              </li>
            </ul>
            <p className={styles.policy}>
              くわしくは
              <Link href={PRIVACY_URL} className={styles.link}>
                プライバシーポリシー
              </Link>
              をご覧ください。
            </p>
          </section>

          <section className="koe-card" aria-labelledby="iv-optional">
            <div className="koe-label-row">
              <h2 className="koe-label" id="iv-optional">
                よろしければ教えてください
              </h2>
              <span className="koe-opt">任意</span>
            </div>

            <fieldset className={styles.fieldset}>
              <legend className={styles.legend}>年代</legend>
              <div className="koe-chips">
                {AGE_GROUPS.map((a) => (
                  <button
                    key={a}
                    type="button"
                    className="koe-chip"
                    aria-pressed={ageGroup === a}
                    onClick={() => setAgeGroup((prev) => (prev === a ? null : a))}
                  >
                    <span className="koe-chip-text">{a}</span>
                    <span className="koe-chip-mark" aria-hidden="true" />
                  </button>
                ))}
              </div>
            </fieldset>

            <fieldset className={styles.fieldset}>
              <legend className={styles.legend}>
                お子さんの年齢<span className={styles.legendHint}>（いくつでも）</span>
              </legend>
              <div className="koe-chips">
                {KIDS_AGES.map((k) => (
                  <button
                    key={k}
                    type="button"
                    className="koe-chip"
                    aria-pressed={kidsAge.includes(k)}
                    onClick={() => toggleKids(k)}
                  >
                    <span className="koe-chip-text">{k}</span>
                    <span className="koe-chip-mark" aria-hidden="true" />
                  </button>
                ))}
              </div>
            </fieldset>

            <fieldset className={styles.fieldset}>
              <legend className={styles.legend}>松原市に住んでいますか</legend>
              <div className="koe-chips">
                {RESIDENCES.map((r) => (
                  <button
                    key={r}
                    type="button"
                    className="koe-chip"
                    aria-pressed={residence === r}
                    onClick={() => setResidence((prev) => (prev === r ? null : r))}
                  >
                    <span className="koe-chip-text">{r}</span>
                    <span className="koe-chip-mark" aria-hidden="true" />
                  </button>
                ))}
              </div>
            </fieldset>
          </section>

          <section className="koe-card">
            <label className={styles.agree}>
              <input
                type="checkbox"
                checked={agreed}
                onChange={(e) => setAgreed(e.target.checked)}
              />
              <span>
                上の内容を読みました。いただいた声を、個人が分からない形で集計・公開することに同意します。
              </span>
            </label>
          </section>
        </div>

        <div className="koe-bar">
          <div className="koe-bar-inner">
            <button
              type="button"
              className="koe-submit"
              disabled={!agreed}
              onClick={() => setStage('chat')}
            >
              はじめる
            </button>
          </div>
        </div>
      </main>
    );
  }

  /* ---------------- まとめの確認 ---------------- */
  if ((stage === 'confirm' || stage === 'sending') && result) {
    const tooLong = summary.trim().length > LIMITS.summaryMax;
    return (
      <main className="koe">
        <div className="koe-inner">
          <header className="koe-head">
            <p className="koe-eyebrow">
              <span className="dot" aria-hidden="true" />
              AIインタビュー
            </p>
            <h1 className={`koe-title ${styles.focusTarget}`} ref={headingRef} tabIndex={-1}>
              こうまとめました。
              <br />
              <span className="accent">これでよいですか？</span>
            </h1>
          </header>

          <section className="koe-card" aria-labelledby="iv-summary">
            <div className="koe-label-row">
              <h2 className="koe-label" id="iv-summary">
                あなたの声のまとめ
              </h2>
              {!editing && (
                <button type="button" className={styles.textBtn} onClick={() => setEditing(true)}>
                  なおす
                </button>
              )}
            </div>
            {editing ? (
              <>
                <label htmlFor="iv-summary-edit" className={styles.srOnly}>
                  まとめをなおす
                </label>
                <textarea
                  id="iv-summary-edit"
                  className="koe-textarea"
                  rows={5}
                  value={summary}
                  maxLength={LIMITS.summaryMax}
                  onChange={(e) => setSummary(e.target.value)}
                />
                <p className={styles.counter} aria-live="polite">
                  {summary.trim().length} / {LIMITS.summaryMax}
                </p>
              </>
            ) : (
              <p className={styles.summaryText}>{summary}</p>
            )}
            <p className={styles.note}>
              個人が分かりそうなところは［人名］［住所］などの記号に置きかえています。なおすときも、個人情報は書かないでください。
            </p>
          </section>

          {result.category === 'individual_consultation' && (
            <section className={styles.notice} role="note">
              <p>
                お話の中に、ご本人やご家族の個別の事情が含まれているようです。個別のご相談は、
                <a href={LINE_URL} target="_blank" rel="noopener noreferrer" className={styles.link}>
                  公式LINE
                </a>
                からお寄せください。
              </p>
              <p>このまとめ（一般的な困りごととして）は、このまま送ることもできます。</p>
            </section>
          )}

          <details className={styles.details}>
            <summary>やりとりの記録も一緒に保存します（個人情報を伏せたもの）</summary>
            <ol className={styles.miniLog}>
              {result.maskedTranscript.map((t, i) => (
                <li key={i}>
                  <span className={styles.miniWho}>{t.role === 'ai' ? 'AI' : 'あなた'}</span>
                  {t.text}
                </li>
              ))}
            </ol>
          </details>

          {error && (
            <p className="koe-error" role="alert">
              {error}
            </p>
          )}
        </div>

        <div className="koe-bar">
          <div className="koe-bar-inner">
            <button
              type="button"
              className="koe-submit"
              onClick={submit}
              disabled={stage === 'sending' || !summary.trim() || tooLong}
            >
              {stage === 'sending' ? (
                <>
                  <span className="koe-spin" aria-hidden="true" />
                  送信中…
                </>
              ) : (
                'この内容で送る'
              )}
            </button>
          </div>
        </div>
      </main>
    );
  }

  /* ---------------- 聞き取り（チャット） ---------------- */
  const summarizing = stage === 'summarizing';
  const over = draft.trim().length > LIMITS.userMessageMax;
  return (
    <main className={`koe ${styles.chatMain}`}>
      <div className="koe-inner">
        <header className={styles.chatHead}>
          <h1 className={styles.chatTitle} ref={headingRef} tabIndex={-1}>
            {INTERVIEW_THEME.title}
          </h1>
          <p className={styles.chatSub}>
            AIが聞き取っています（村田ひろき本人ではありません）。個人情報は書かないでください。
          </p>
        </header>

        <div className={styles.log} role="log" aria-live="polite" aria-relevant="additions">
          {transcript.map((t, i) => (
            <div key={i} className={t.role === 'ai' ? styles.rowAi : styles.rowUser}>
              {t.role === 'ai' && (
                <span className={styles.avatar} aria-hidden="true">
                  AI
                </span>
              )}
              <p className={t.role === 'ai' ? styles.bubbleAi : styles.bubbleUser}>
                <span className={styles.srOnly}>{t.role === 'ai' ? 'AIの質問：' : 'あなた：'}</span>
                {t.text}
              </p>
            </div>
          ))}
          {(thinking || summarizing) && (
            <div className={styles.rowAi}>
              <span className={styles.avatar} aria-hidden="true">
                AI
              </span>
              <p className={`${styles.bubbleAi} ${styles.typing}`}>
                {summarizing ? 'お話をまとめています…' : '考えています…'}
              </p>
            </div>
          )}
          <div ref={logEndRef} />
        </div>

        {error && (
          <p className="koe-error" role="alert">
            {error}
          </p>
        )}
      </div>

      <div className={styles.composer}>
        <div className={styles.composerInner}>
          {userCount > 0 && !summarizing && (
            <button
              type="button"
              className={styles.finishBtn}
              onClick={() => summarize(transcript)}
              disabled={thinking}
            >
              ここまでで終えて、まとめる
            </button>
          )}
          <div className={styles.composerRow}>
            <label htmlFor="iv-input" className={styles.srOnly}>
              あなたの答え
            </label>
            <textarea
              id="iv-input"
              ref={inputRef}
              className={`koe-textarea ${styles.input}`}
              rows={2}
              value={draft}
              maxLength={LIMITS.userMessageMax}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                  e.preventDefault();
                  send();
                }
              }}
              placeholder="ここに書いてください"
              disabled={summarizing}
              aria-describedby="iv-count"
            />
            <button
              type="button"
              className={styles.sendBtn}
              onClick={send}
              disabled={!draft.trim() || over || thinking || summarizing}
            >
              送る
            </button>
          </div>
          <p id="iv-count" className={styles.counter}>
            {draft.trim().length} / {LIMITS.userMessageMax}
          </p>
        </div>
      </div>
    </main>
  );
}
