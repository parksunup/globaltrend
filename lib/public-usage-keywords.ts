import { publicTopics } from './public-topics';

const entries = [
  ...publicTopics.map(topic => ({id:`topic:${topic.id}`,label:topic.label,terms:[topic.label,...topic.terms]})),
  {id:'law:gdpr',label:'GDPR',terms:['GDPR','일반개인정보보호규정']},
  {id:'law:uk-gdpr',label:'UK GDPR',terms:['UK GDPR','영국 GDPR']},
  {id:'law:appi',label:'APPI',terms:['APPI','일본 개인정보보호법']},
  {id:'law:pipl',label:'PIPL',terms:['PIPL','중국 개인정보보호법']},
  {id:'law:pdpa',label:'PDPA',terms:['PDPA','싱가포르 개인정보보호법']},
  {id:'law:ccpa',label:'CCPA',terms:['CCPA','CPRA','캘리포니아 소비자 개인정보보호법']},
  {id:'country:jp',label:'일본',terms:['일본','Japan']},
  {id:'country:cn',label:'중국',terms:['중국','China']},
  {id:'country:eu',label:'유럽연합(EU)',terms:['유럽연합','European Union','EU']},
  {id:'country:gb',label:'영국',terms:['영국','United Kingdom','UK']},
  {id:'country:us',label:'미국',terms:['미국','United States','USA']},
  {id:'country:sg',label:'싱가포르',terms:['싱가포르','Singapore']},
  {id:'country:fr',label:'프랑스',terms:['프랑스','France']},
  {id:'country:de',label:'독일',terms:['독일','Germany']},
  {id:'country:kr',label:'한국',terms:['한국','대한민국','Korea']},
] as const;

export const publicUsageKeywordLabels: Record<string,string> = Object.fromEntries(entries.map(entry=>[entry.id,entry.label]));

/** Only predefined public topics, law names and countries leave this process. */
export function publicUsageKeywords(query: string): string[] {
  if (query.length>200) return [];
  const normalized=query.normalize('NFKC').toLocaleLowerCase().replace(/\s+/g,' ').trim();
  if (!normalized) return [];
  const found=entries.filter(entry=>entry.terms.some(term=>{
    const value=term.normalize('NFKC').toLocaleLowerCase().replace(/\s+/g,' ').trim();
    if (!value) return false;
    if (/^[a-z0-9 -]+$/.test(value)) {
      return new RegExp(`(^|[^a-z0-9])${value}(?=$|[^a-z0-9])`).test(normalized);
    }
    return normalized.includes(value);
  })).map(entry=>entry.id);
  return found.slice(0,5);
}
