"use client";
export type PublicVisitCounts = {today:number;total:number;day:string};
let inFlight:Promise<PublicVisitCounts|null>|null=null;
let cachedDay='';
export function ensurePublicVisit():Promise<PublicVisitCounts|null> {
  const day=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  if(cachedDay!==day){inFlight=null;cachedDay=day;}
  if(!inFlight) inFlight=fetch('/api/public/visitors',{method:'POST',cache:'no-store'})
    .then(response=>response.ok?response.json() as Promise<PublicVisitCounts>:null)
    .catch(()=>null)
    .then(value=>{if(!value)inFlight=null;return value;});
  return inFlight;
}
