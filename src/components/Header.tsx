"use client";

import { ArrowRight } from "lucide-react";

import { useState } from "react";
import Link from "next/link";

const links = [
  { href: "#home", label: "ホーム" },
  { href: "#about", label: "プロフィール" },
  { href: "#council", label: "議会報告" },
  { href: "#promises", label: "政策" },
  { href: "#support", label: "後援会" },
  { href: "/koe", label: "お問い合わせ" },
];

export default function Header() {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  return (
    <nav className="top">
      <div className="nav-inner">
        <a href="#home" className="brand" onClick={close}>
          <span className="name">村田 ひろき</span>
          <span className="role">松原市議会議員</span>
        </a>
        <ul className="nav-links">
          {links.map((l) => (
            <li key={l.href}>
              <a href={l.href} className={l.href === "#home" ? "active" : undefined}>
                {l.label}
              </a>
            </li>
          ))}
        </ul>
        <Link href="/koe" className="btn-pill">
          声を届ける <span className="arrow-circle"><ArrowRight size={12} strokeWidth={2.25} aria-hidden /></span>
        </Link>
        <button
          className="hamburger"
          aria-label={open ? "メニューを閉じる" : "メニューを開く"}
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
        >
          <span />
          <span />
          <span />
        </button>
      </div>

      {open && (
        <div className="mobile-menu" role="dialog" aria-label="メニュー">
          {links.map((l) => (
            <a key={l.href} href={l.href} onClick={close}>
              {l.label}
            </a>
          ))}
          <Link href="/koenkai" className="mobile-koenkai" onClick={close}>
            賛同会員になる（無料）
          </Link>
          <div className="contact">
            <a href="mailto:matsubara.murata@gmail.com" onClick={close}>matsubara.murata@gmail.com</a>
            <a href="tel:+817022085416" onClick={close}>070-2208-5416</a>
          </div>
        </div>
      )}
    </nav>
  );
}
