"use client";
import { useEffect, useRef } from "react";
import { recordPublicUsage } from "../../../lib/public-usage-client";

export default function IssueUsage({issueKey,podcast=false}:{issueKey:string;podcast?:boolean}) {
  const last=useRef('');
  useEffect(()=>{
    if (!issueKey || last.current===issueKey) return;
    last.current=issueKey;
    recordPublicUsage(podcast?'podcast_open':'weekly_open',{path:podcast?'/public/weekly/podcast':'/public/weekly',itemId:issueKey});
  },[issueKey,podcast]);
  return null;
}
