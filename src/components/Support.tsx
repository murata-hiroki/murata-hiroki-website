import { ArrowRight } from "lucide-react";

export default function Support() {
  return (
    <section className="support" id="support">
      <div className="support-grid">
        <div className="support-intro">
          <span className="sec-kicker">後援会のご案内</span>
          <h2>
            一緒に松原の未来を
            <br />
            つくりましょう。
          </h2>
          <p>
            議会での取り組みや、まちの話題をお届けしています。公式LINEの友だち追加や、後援会の賛同会員へのご登録で、受け取ることができます。
          </p>
        </div>

        <div className="support-card line-card">
          <div className="line-card-head">
            <div className="line-badge">LINE</div>
            <h3>公式LINEで報告を受け取る</h3>
          </div>
          <p>
            議会の報告や、ご意見の受付のご案内をお送りしています。トークから、ご意見やご質問もお送りいただけます。
          </p>
          <div className="line-qr-row">
            <div className="line-qr">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/assets/line_qr.png" alt="公式LINE QRコード" />
            </div>
            <div className="line-qr-note">
              QRコードから<b>公式LINE</b>を友だち追加してください。
            </div>
          </div>
        </div>

        <div className="support-koenkai">
          <div className="support-koenkai-text">
            <span className="sec-kicker">賛同会員（会費無料）</span>
            <h3>村田 ひろき 後援会の賛同会員</h3>
            <p>
              お名前とご連絡先のご登録だけで、賛同会員としてご参加いただけます。会費はかかりません。ご登録いただいた方には、議会報告や活動のお知らせをお届けします。
            </p>
            <a href="/koenkai" className="btn-green-cta">
              賛同会員になる <span className="arrow-circle"><ArrowRight size={12} strokeWidth={2.25} aria-hidden /></span>
            </a>
          </div>
          <div className="support-koenkai-qr">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/assets/koenkai-qr.png" alt="賛同会員登録フォームのQRコード" />
            <span>スマホで読み取って登録</span>
          </div>
        </div>
      </div>
    </section>
  );
}
