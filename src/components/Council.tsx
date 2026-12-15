// 議会報告。公開済みの事実（本会議で話した題目・項目）だけを載せる。
// 市の答弁の中身は、市の会議録・議会だよりで照らし合わせてから answer に足す。
//
// 定例会が増えたら reports の「先頭」に足す。
// 先頭（いちばん新しい回）は特集カードで大きく見せ、2件目以降はタイムラインに積む。

type Pillar = 1 | 2 | 3;

type Item = {
  text: string;
  pillar: Pillar;
};

type Report = {
  session: string; // 例: 2026年9月定例会
  month: string; // タイムラインの見出し 例: 2026.09
  date: string; // 一般質問の日 例: 2026.10.02
  dateJa: string; // 例: 10月2日
  title: string;
  items: Item[];
  answer?: string; // 会議録で確かめた答弁の要点。未掲載なら空のまま
};

const reports: Report[] = [
  {
    session: "2026年9月定例会",
    month: "2026.09",
    date: "2026.10.02",
    dateJa: "10月2日",
    title: "地域全体で子どもを育てるまちへ",
    items: [
      { text: "保育園・幼稚園に通う前の子どもがいる家庭への支援", pillar: 1 },
      { text: "町会・自治会の負担を軽くすることと、次の担い手づくり", pillar: 2 },
      { text: "市役所でのAI・デジタルの活用", pillar: 3 },
    ],
  },
];

const pillarName: Record<Pillar, string> = {
  1: "柱1 子育て世帯への直接支援",
  2: "柱2 若い世代が残る・戻ってくるまち",
  3: "柱3 アップデートし続ける市政",
};

const pillarIcon: Record<Pillar, React.ReactElement> = {
  1: (
    <svg className="council-icn" viewBox="0 0 48 48" aria-hidden>
      <circle cx="17" cy="16" r="5" />
      <circle cx="31" cy="16" r="5" />
      <path d="M8 38c0-5 4-9 9-9s9 4 9 9" />
      <path d="M22 38c0-5 4-9 9-9s9 4 9 9" />
    </svg>
  ),
  2: (
    <svg className="council-icn" viewBox="0 0 48 48" aria-hidden>
      <path d="M8 24l16-14 16 14" />
      <path d="M12 22v18h9v-11h6v11h9v-18" />
    </svg>
  ),
  3: (
    <svg className="council-icn" viewBox="0 0 48 48" aria-hidden>
      <rect x="8" y="10" width="32" height="22" rx="2" />
      <path d="M18 38h12M24 32v6" />
      <path d="M16 21l4 4 8-8" />
    </svg>
  ),
};

const PENDING = "市の答弁の内容は、市議会の会議録が公開されたあとに載せます。";

function Feature({ r }: { r: Report }) {
  return (
    <article className="council-feature">
      <div className="council-feature-top">
        <div className="council-feature-meta">
          <span className="pill">{r.session} 一般質問</span>
          <span className="date">{r.date}</span>
        </div>
        <h3 className="council-title">「{r.title}」</h3>
      </div>
      <div className="council-cols" style={{ "--cols": r.items.length } as React.CSSProperties}>
        {r.items.map((it, i) => (
          <div className="council-col" key={it.text}>
            <span className="num">質問 {String(i + 1).padStart(2, "0")}</span>
            <span className="icon">{pillarIcon[it.pillar]}</span>
            <span className="txt">{it.text}</span>
            <span className="tag">{pillarName[it.pillar]}</span>
          </div>
        ))}
      </div>
      <div className="council-feature-foot">
        <p className="council-answer">{r.answer ?? PENDING}</p>
        <a className="btn-outline-green" href="/koe">
          議会で取り上げてほしい声を送る <span className="arrow-circle">→</span>
        </a>
      </div>
    </article>
  );
}

function Timeline({ list }: { list: Report[] }) {
  return (
    <div className="council-timeline">
      <p className="council-timeline-head">これまでの一般質問</p>
      {list.map((r) => (
        <div className="council-entry" key={r.session}>
          <div className="council-when">
            <span className="y">{r.month}</span>
            <span className="s">定例会</span>
          </div>
          <span className="council-dot" aria-hidden />
          <div className="council-entry-body">
            <div className="council-chips">
              <span className="chip done">一般質問 {r.dateJa}</span>
              <span className="chip wait">{r.answer ? "市の答弁を掲載" : "市の答弁：会議録の公開後に掲載"}</span>
            </div>
            <h3 className="council-title">「{r.title}」</h3>
            <ol className="council-items">
              {r.items.map((it, i) => (
                <li key={it.text}>
                  <span className="n">{i + 1}</span>
                  <span>
                    {it.text}
                    <small>{pillarName[it.pillar]}</small>
                  </span>
                </li>
              ))}
            </ol>
            {r.answer && <p className="council-answer">{r.answer}</p>}
          </div>
        </div>
      ))}
    </div>
  );
}

export type { Report };

export default function Council() {
  return <CouncilView reports={reports} />;
}

export function CouncilView({ reports }: { reports: Report[] }) {
  const [latest, ...past] = reports;

  return (
    <section className="council" id="council">
      <div className="council-inner">
        <span className="sec-kicker">議会報告</span>
        <h2 className="council-h2">議会で聞いたこと</h2>
        <p className="council-lead">
          定例会の「一般質問」は、議員が本会議の場で、市の考えや取り組みを市長や担当の部長にたずねるしくみです。
        </p>

        {latest && <Feature r={latest} />}
        {past.length > 0 && <Timeline list={past} />}

        <p className="council-committee">
          <b>所属している委員会</b>
          <span className="nw">福祉文教委員会／予算特別委員会</span>
          <span className="nw when">（2026年10月時点）</span>
        </p>
      </div>
    </section>
  );
}
