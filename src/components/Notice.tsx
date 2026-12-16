import { ArrowRight } from "lucide-react";

export default function Notice() {
  return (
    <div className="notice-pill-wrap">
      <a href="#council" className="notice-pill">
        <span className="tag">議会報告</span>
        <span className="date">2026.10.02</span>
        <span className="title">9月定例会で一般質問をしました「地域全体で子どもを育てるまちへ」</span>
        <span className="arrow"><ArrowRight size={14} strokeWidth={2} aria-hidden /></span>
      </a>
    </div>
  );
}
