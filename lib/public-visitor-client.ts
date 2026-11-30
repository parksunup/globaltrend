"use client";
export type PublicVisitCounts = {today:number;total:number;day:string};
let inFlight:Promise<PublicVisitCounts|null>|null=null;
export function ensurePublicVisit():Promise<PublicVisitCounts|null> {
  if(!inFlight) inFlight=fetch('/api/public/visitors',{method:'POST',cache:'no-store'})
    .then(response=>response.ok?response.json() as Promise<PublicVisitCounts>:null)
    .catch(()=>null)
    .then(value=>{if(!value)inFlight=null;return value;});
  return inFlight;
}
