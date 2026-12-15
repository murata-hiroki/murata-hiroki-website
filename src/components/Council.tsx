// 議会報告。公開済みの事実（本会議で話した題目・項目）だけを載せる。
// 市の答弁の中身は、市の会議録・議会だよりで照らし合わせてから足す。
// 定例会が増えたら reports の先頭に足す。

type Report = {
  session: string; // 例: 2026年9月定例会
  date: string; // 一般質問の日
  title: string;
  items: string[];
  note?: string;
};

const reports: Report[] = [
  {
    session: "2026年9月定例会",
    date: "2026.10.02",
    title: "地域全体で子どもを育てるまちへ",
    items: [
      "保育園・幼稚園に通う前の子どもがいる家庭への支援",
      "町会・自治会の負担を軽くすることと、次の担い手づくり",
      "市役所でのAI・デジタルの活用",
    ],
    note: "市の答弁の内容は、市議会の会議録が公開されたあとに、ここに載せます。",
  },
];

export default function Council() {
  return (
    <section className="council" id="council">
      <div className="activity-head">
        <div>
          <span className="sec-kicker">議会報告</span>
          <h2>議会で聞いたこと</h2>
          <p>
            定例会の「一般質問」は、議員が本会議の場で、市の考えや取り組みを市長や担当の部長にたずねるしくみです。皆さんから聞いた声をもとに質問しています。
          </p>
        </div>
      </div>

      <div className="council-list">
        {reports.map((r) => (
          <article key={r.session} className="council-card">
            <div className="activity-meta">
              <span className="date">{r.date}</span>
              <span className="tag">{r.session} 一般質問</span>
            </div>
            <h3 className="council-title">「{r.title}」</h3>
            <p className="council-label">質問した項目</p>
            <ul className="council-items">
              {r.items.map((it) => (
                <li key={it}>{it}</li>
              ))}
            </ul>
            {r.note && <p className="council-note">{r.note}</p>}
          </article>
        ))}

        <aside className="council-side">
          <p className="council-label">所属している委員会</p>
          <ul className="council-items">
            <li>福祉文教委員会</li>
            <li>予算特別委員会</li>
          </ul>
          <p className="council-note">2026年10月時点。委員会は1年ごとに選び直すことがあります。</p>
          <a className="btn-outline-green" href="/koe">
            議会で取り上げてほしい声を送る <span className="arrow-circle">→</span>
          </a>
        </aside>
      </div>
    </section>
  );
}
