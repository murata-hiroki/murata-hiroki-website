/**
 * AIインタビュー（/interview）の設定。クライアントとサーバーの両方から読む。
 * 秘密の値は置かない（このリポジトリは公開）。
 *
 * テーマを入れ替えるときは INTERVIEW_THEME だけを書き換える。
 * 保存時には theme.title がそのまま interviews.theme 列に入る。
 */

export const INTERVIEW_THEME = {
  title: '子育てで困っていること',
  /** 最初の質問。API を呼ばずに画面に出す（AIの1問目として数える） */
  openingQuestion:
    '子育てで「困ったな」「大変だな」と感じることを、ひとつ教えてください。小さなことでも大丈夫です。',
} as const;

/** テーマに沿った声の小分類（AIがここから1つ選ぶ） */
export const SUBTOPICS = [
  '保育・預け先',
  '病気のとき',
  '遊び場・居場所',
  '学校・教育',
  'お金・手当',
  '相談・情報',
  '働き方との両立',
  '安全・道路',
  'その他',
] as const;
export type Subtopic = (typeof SUBTOPICS)[number];

export const CATEGORIES = [
  'theme_voice',
  'off_theme_voice',
  'individual_consultation',
  'spam_or_irrelevant',
] as const;
export type Category = (typeof CATEGORIES)[number];

/** 同意画面の任意項目 */
export const AGE_GROUPS = [
  '10代',
  '20代',
  '30代',
  '40代',
  '50代',
  '60代',
  '70代以上',
  '答えない',
] as const;

export const KIDS_AGES = [
  '妊娠中',
  '0〜2歳',
  '3〜5歳',
  '小学生',
  '中学生以上',
  '子どもはいない',
  '答えない',
] as const;

export const RESIDENCES = ['はい', '市内に通勤・通学', 'いいえ', '答えない'] as const;

/** 上限（サーバーが毎回検証する。クライアントは表示とガードに使う） */
export const LIMITS = {
  /** AIの質問の数（最初の質問を含む） */
  maxAiTurns: 5,
  /** 利用者の1回の入力 */
  userMessageMax: 400,
  /** AIの質問1つ（サーバーで検証。出力の目安は80字） */
  aiMessageMax: 200,
  /** 利用者の入力の合計 */
  userTotalMax: 2000,
  /** まとめ（本人が直したあとも含む） */
  summaryMax: 400,
  /** 伏せ字（[人名] など）で文字数が増える分の余裕 */
  maskSlack: 100,
  /** リクエスト本文のバイト数 */
  bodyMaxBytes: 24_000,
} as const;

/** 個別のご相談の窓口（公式LINE。サイト内の既存の導線と同じURL） */
export const LINE_URL = 'https://lin.ee/9Tm7Ata';
export const PRIVACY_URL = '/privacy';

export type TranscriptRole = 'ai' | 'user';
export type TranscriptItem = { role: TranscriptRole; text: string };
