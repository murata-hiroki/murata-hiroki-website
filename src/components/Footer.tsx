export default function Footer() {
  return (
    <footer id="footer">
      <div className="footer-inner">
        <div className="footer-brand">
          <div className="name">村田 ひろき</div>
          <div className="role">松原市議会議員</div>
          <div className="sig">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/assets/signature.png" alt="Hiroki Murata" />
          </div>
        </div>
        <div className="footer-nav">
          <div className="row">
            <a href="#home">ホーム</a>
            <a href="#about">プロフィール</a>
            <a href="#council">議会報告</a>
            <a href="#promises">政策</a>
            <a href="#support">後援会</a>
            <a href="/koenkai">賛同会員（無料）</a>
          </div>
          <div className="footer-contact">
            <div className="footer-contact-label">お問い合わせ</div>
            <a href="/koe">ご意見・ご要望を送る（声）</a>
            <a href="mailto:matsubara.murata@gmail.com">matsubara.murata@gmail.com</a>
            <a href="tel:+817022085416">070-2208-5416</a>
          </div>
          <div className="row">
            <a href="/privacy">プライバシーポリシー</a>
          </div>
        </div>
      </div>
      <div className="footer-bottom">© 2026 Hiroki Murata. All Rights Reserved.</div>
    </footer>
  );
}
