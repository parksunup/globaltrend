"use client";
import { useEffect, useRef } from "react";
import { recordPublicUsage } from "../../../lib/public-usage-client";
export default function LawCompareUsage({countries}:{countries:string}) {
  const last=useRef('');
  useEffect(()=>{
    if(last.current===countries)return;
    last.current=countries;
    recordPublicUsage('law_compare',{path:'/public/laws',country:countries});
  },[countries]);
  return null;
}
