"use client";
import { useEffect } from "react";
import { recordPublicUsage } from "../../../lib/public-usage-client";

export default function DownloadUsage() {
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if ((event.target as HTMLElement).closest('a[data-advisor-download]')) recordPublicUsage('advisor_download',{path:'/public/business-advisor-download'});
    };
    document.addEventListener('click',onClick);
    return () => document.removeEventListener('click',onClick);
  },[]);
  return null;
}
