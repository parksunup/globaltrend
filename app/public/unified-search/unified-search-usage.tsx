"use client";
import { useEffect, useRef } from "react";
import { recordPublicUsage } from "../../../lib/public-usage-client";

export default function UnifiedSearchUsage({ fingerprint, country, topic, period, resultCount, query }: {
  fingerprint: string; country: string; topic: string; period: string; resultCount: number; query: string;
}) {
  const last = useRef("");
  useEffect(() => {
    if (!fingerprint || last.current === fingerprint) return;
    last.current = fingerprint;
    recordPublicUsage("search", {path:"/public/unified-search",country,topic,period,resultCount,query});
  }, [fingerprint,country,topic,period,resultCount,query]);
  return null;
}
