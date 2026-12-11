import type { Metadata } from 'next';

/**
 * AIインタビュー（ブロードリスニング）。
 * ナビには載せず、SNS・LINE・チラシのリンクから入る想定。検索結果には出さない。
 */
export const metadata: Metadata = {
  title: 'AIインタビュー',
  description: 'AIが質問しながら、子育てで困っていることをうかがいます。名前や連絡先は聞きません。',
  robots: { index: false, follow: false },
};

export default function InterviewLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return children;
}
