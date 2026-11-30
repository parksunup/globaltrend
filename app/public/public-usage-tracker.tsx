"use client";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { recordPublicUsage } from "../../lib/public-usage-client";
import { ensurePublicVisit } from "../../lib/public-visitor-client";

export default function PublicUsageTracker() {
  const path = usePathname();
  const lastPath=useRef('');
  useEffect(() => {
    if (!path?.startsWith("/public") || lastPath.current===path) return;
    lastPath.current=path;
    const parts = path.split("/");
    const itemId = parts[2] === "trends" ? parts[3] : parts[2] === "laws" ? parts[3] : undefined;
    void ensurePublicVisit().then(()=>recordPublicUsage("page_view", { path, itemId }));
  }, [path]);
  useEffect(() => {
    if (path !== "/public/search" && path !== "/public/unified-search") return;
    const onClick = (event: MouseEvent) => {
      const anchor = (event.target as HTMLElement).closest<HTMLAnchorElement>("a[href]");
      if (!anchor) return;
      const target = new URL(anchor.href, location.origin);
      if (!/^\/public\/(trends|laws)\//.test(target.pathname)) return;
      recordPublicUsage("result_click", {path, itemId: target.pathname.split("/")[3]});
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, [path]);
  return null;
}
