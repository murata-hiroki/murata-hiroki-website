type Item = {
  year: string;
  current?: boolean;
  title: string;
  body?: string;
  list?: string[];
};

const items: Item[] = [
  { year: "2000", title: "松原市に生まれる" },
  { year: "2019", title: "高校を卒業、建設会社に就職" },
  {
    year: "2020",
    title: "IT業界へ。東京でシステムエンジニアとして従事",
    body: "業務用クラウドサービスの開発・導入提案に従事。",
  },
  { year: "2023", title: "地元・松原市に戻る" },
  {
    year: "2026",
    title: "松原市議会議員に（任期 2026年9月14日から）",
    body: "議席番号1番。9月定例会で初めての一般質問に立ち、「地域全体で子どもを育てるまちへ」をテーマに質問しました。",
  },
  {
    year: "現在",
    current: true,
    title: "松原市議会議員として活動中",
    list: [
      "所属委員会：福祉文教委員会、予算特別委員会（2026年10月時点）",
      "会派：大阪維新の会松原市議会議員団",
      "松原青年会議所 理事",
      "駅などでの市政報告（不定期）",
    ],
  },
];

export default function Chronicle() {
  return (
    <section className="chronicle" id="chronicle">
      <div className="chronicle-inner">
        <div className="chronicle-head">
          <span className="icon" aria-hidden>📋</span>
          <h2>年譜</h2>
          <span className="en">CHRONICLE</span>
        </div>

        <div className="timeline">
          {items.map((item, i) => (
            <div key={i} className="timeline-item">
              <div className="timeline-year">
                {item.current ? <span className="current">{item.year}</span> : item.year}
              </div>
              <div className="timeline-body">
                <h3>{item.title}</h3>
                {item.body && <p>{item.body}</p>}
                {item.list && (
                  <ul>
                    {item.list.map((li, j) => (
                      <li key={j}>{li}</li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
