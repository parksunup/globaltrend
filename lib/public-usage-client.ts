"use client";

export type UsageKind = "page_view" | "search" | "result_click" | "podcast_play" | "weekly_open" | "podcast_open" | "law_compare" | "assessment_start" | "assessment_complete" | "advisor_download";

/** Never send query text, diagnosis answers, account data, or a URL query string. */
export function recordPublicUsage(eventKind: UsageKind, data: {
  path?: string; itemId?: string; country?: string; topic?: string; period?: string; resultCount?: number; query?: string;
} = {}) {
  if (typeof window === "undefined") return;
  const payload = {
    eventId: crypto.randomUUID(), eventKind, path: data.path ?? window.location.pathname,
    itemId: data.itemId, country: data.country, topic: data.topic,
    period: data.period, resultCount: data.resultCount, query: data.query,
  };
  void fetch("/api/public/usage", {
    method: "POST", credentials: "same-origin", keepalive: true,
    headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
  }).catch(() => {});
}
