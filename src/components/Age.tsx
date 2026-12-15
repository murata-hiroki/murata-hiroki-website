"use client";

import { useSyncExternalStore } from "react";

// 生年月日（2000-09-08）から、見ている日の年齢を出す。
// 年齢を固定の文字で書くと、誕生日のたびに古くなるため。
const BIRTH = { y: 2000, m: 9, d: 8 };

export function ageOn(date: Date): number {
  const y = date.getFullYear();
  const m = date.getMonth() + 1;
  const d = date.getDate();
  const hadBirthday = m > BIRTH.m || (m === BIRTH.m && d >= BIRTH.d);
  return y - BIRTH.y - (hadBirthday ? 0 : 1);
}

const noopSubscribe = () => () => {};
const today = () => ageOn(new Date());

export default function Age() {
  // サーバー（ビルド時）の年齢でまず出し、ブラウザでは今日の日付で出し直す
  const age = useSyncExternalStore(noopSubscribe, today, today);
  return <>{age}</>;
}
