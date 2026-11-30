"use client";

import { useEffect, useState } from "react";
import styles from "./public.module.css";
import {ensurePublicVisit} from "../../lib/public-visitor-client";

type Counts = { today: number; total: number; day: string };

export default function HomeVisitorCounts() {
  const [counts, setCounts] = useState<Counts | null>(null);
  useEffect(() => {
    let live=true;
    ensurePublicVisit()
      .then((value) => { if (live && value) setCounts(value); })
      .catch(() => {});
    return () => {live=false;};
  }, []);
  return <div className={styles.visitorCounts} aria-label="방문자 수" aria-live="polite">
    <span>오늘 방문자 <strong>{counts?.today.toLocaleString("ko-KR") ?? "—"}</strong></span>
    <span>전체 방문자 <strong>{counts?.total.toLocaleString("ko-KR") ?? "—"}</strong></span>
    <small>브라우저 기준 · 한국시간 · 집계 시작 이후</small>
  </div>;
}
