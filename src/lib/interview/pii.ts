/**
 * 形の決まった個人情報を機械的に伏せる（murata-koe-live/koe_live/pii.py の移植）。
 *
 * AIが伏せたあとの文に、もう一度かける安全網。電話番号・メール・郵便番号・丁目番地・URL・
 * @アカウントを [電話番号] などの記号に置き換える。取りこぼしより伏せすぎのほうを選ぶ。
 * 人名・学校名・勤め先など、文の中身から判断するものはここでは扱わない（AIの担当）。
 * 町名（例: 上田、天美東）だけなら残す。
 */

const KANJI_NUM = '一二三四五六七八九十〇';
const NUM = `[0-9${KANJI_NUM}]+`;
const SEP = '[-ー－‐ ]';

// 上から順にかける（メールを @アカウント より先に、URL・電話番号を郵便番号より先に）
const RULES: Array<[RegExp, string]> = [
  [/https?:\/\/\S+|www\.\S+/gi, '[URL]'],
  [/[A-Za-z0-9_.+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+/g, '[メール]'],
  [/(?<![A-Za-z0-9_@])@[A-Za-z0-9_.]{2,}/g, '[アカウント]'],
  [new RegExp(`\\+?81${SEP}?\\d{1,4}${SEP}?\\d{1,4}${SEP}?\\d{3,4}`, 'g'), '[電話番号]'],
  [new RegExp(`(?<!\\d)0\\d{1,4}${SEP}?\\d{1,4}${SEP}?\\d{3,4}(?!\\d)`, 'g'), '[電話番号]'],
  // 郵便番号（電話番号の後にかける）
  [/〒\s?\d{3}[-ー－‐]?\d{4}|(?<!\d)\d{3}[-ー－‐]\d{4}(?![\d-])/g, '[住所]'],
  // 3丁目5-12、三丁目、5番地の2、1番2号、1-2-3
  [
    new RegExp(`${NUM}\\s*丁目(?:\\s*\\d+(?:\\s*[-ー－‐の番号]\\s*\\d+)*\\s*[番号地]?)?`, 'g'),
    '[住所]',
  ],
  [new RegExp(`${NUM}\\s*番地(?:\\s*の\\s*${NUM})?`, 'g'), '[住所]'],
  [new RegExp(`${NUM}\\s*番\\s*${NUM}\\s*号`, 'g'), '[住所]'],
  [/(?<!\d)\d{1,4}-\d{1,4}-\d{1,4}(?!\d)/g, '[住所]'],
  // 部屋番号
  [/(?<!\d)\d{2,4}\s*号室/g, '[住所]'],
];

/**
 * { text: 伏せたあとの文, changed: 伏せたか } を返す。何も当たらなければ元の文をそのまま返す。
 * 検出は NFKC（全角数字→半角など）にそろえた文で行う。当たったときは、そろえた文を伏せて返す。
 */
export function maskPii(input: string): { text: string; changed: boolean } {
  const original = input ?? '';
  let s = original.normalize('NFKC');
  let changed = false;
  for (const [pattern, placeholder] of RULES) {
    const next = s.replace(pattern, placeholder);
    if (next !== s) changed = true;
    s = next;
  }
  return changed ? { text: s, changed: true } : { text: original, changed: false };
}
