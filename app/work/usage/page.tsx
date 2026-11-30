import Link from "next/link";
import { createClient } from "../../../lib/supabase/server";
import { readAllPages } from "../../../lib/read-all-pages";
import { jurisdictionName } from "../../../lib/jurisdictions";
import styles from "./usage.module.css";

export const dynamic = "force-dynamic";
type Row = { occurred_on:string;event_kind:string;dimension:string;dimension_key:string;event_count:number;visitor_count:number;zero_result_count:number };
const menuNames: Record<string,string> = {home:"Main",weekly:"주간 동향",trends:"해외동향",laws:"국가별 법제",unified_search:"통합 검색",assessment:"기업 자가진단",advisor:"국제요정 상담소",other:"기타 공개 페이지"};
const eventNames: Record<string,string> = {page_view:"조회",search:"검색",result_click:"검색 결과 클릭",podcast_play:"재생 시작",weekly_open:"호 열람",podcast_open:"호 열람",law_compare:"비교",assessment_start:"진단 시작",assessment_complete:"진단 완료",advisor_download:"상담소 다운로드 클릭"};
const dimensionNames: Record<string,string> = {menu:"메뉴",trend:"동향",trend_country:"동향 국가",trend_topic:"동향 주제",law_country:"법제 국가",weekly_issue:"주간호",podcast:"팟캐스트",search_country:"검색 국가 필터",search_topic:"검색 주제 필터",search_period:"검색 기간 필터"};

export default async function UsagePage({searchParams}:{searchParams:Promise<{days?:string;group?:string}>}) {
  const db=await createClient();
  const {data:{user}}=await db.auth.getUser();
  if(!user)return <main className={styles.page}><h1>이용 통계</h1><p>작업실에 로그인해 주세요.</p><Link href="/work">작업실로 이동</Link></main>;
  const {data:membership}=await db.from('team_memberships').select('role,is_active').eq('user_id',user.id).maybeSingle();
  if(!membership?.is_active||!['admin','editor'].includes(membership.role))return <main className={styles.page}><h1>이용 통계</h1><p>담당자 계정으로 로그인해 주세요.</p></main>;
  const params=await searchParams;
  const requested=Number(params.days);
  const days=[7,30,90].includes(requested)?requested:30;
  const group=['day','week','month'].includes(params.group??'')?params.group!:'day';
  const now=new Date();
  const end=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);
  const startDate=new Date(`${end}T00:00:00Z`);startDate.setUTCDate(startDate.getUTCDate()-days+1);
  const start=startDate.toISOString().slice(0,10);
  let rows:Row[]=[];let errorText='';
  try { rows=await readAllPages(async(offset,count)=>{
    const result=await db.rpc('get_public_usage_daily',{p_from:start,p_to:end}).range(offset,offset+count-1);
    if(result.error)throw result.error;
    return result.data as Row[]??[];
  },500); }catch(error){errorText=error instanceof Error?error.message:'통계 집계를 읽지 못했습니다.';}
  const sums=(dimension:string,kind:string)=>{
    const aggregate=new Map<string,{count:number;visitors:number;zero:number}>();
    for(const row of rows.filter(item=>item.dimension===dimension&&item.event_kind===kind)){
      const previous=aggregate.get(row.dimension_key)??{count:0,visitors:0,zero:0};
      aggregate.set(row.dimension_key,{count:previous.count+Number(row.event_count),visitors:previous.visitors+Number(row.visitor_count),zero:previous.zero+Number(row.zero_result_count)});
    }
    return [...aggregate.entries()].sort((a,b)=>b[1].count-a[1].count);
  };
  const table=(title:string,dimension:string,kind:string)=>{
    const items=sums(dimension,kind);
    return <section className={styles.panel}><h2>{title}</h2><p className={styles.caption}>조회·클릭은 실제 행동 횟수입니다. 방문자는 날짜별 고유 브라우저 수의 합계입니다.</p><div className={styles.tableWrap}><table><thead><tr><th>항목</th><th>{eventNames[kind]??kind}</th><th>방문자</th>{kind==='search'&&<th>결과 없음</th>}</tr></thead><tbody>{items.map(([key,value])=><tr key={key}><th scope="row">{dimension==='menu'?menuNames[key]??key:dimension.endsWith('country')?key.split(',').map(jurisdictionName).join(', '):key}</th><td>{value.count.toLocaleString('ko-KR')}</td><td>{value.visitors.toLocaleString('ko-KR')}</td>{kind==='search'&&<td>{value.zero.toLocaleString('ko-KR')}</td>}</tr>)}{!items.length&&<tr><td colSpan={kind==='search'?4:3}>이 기간에 기록된 이용이 없습니다.</td></tr>}</tbody></table></div></section>;
  };
  const daily=rows.filter(row=>row.dimension==='all'&&row.dimension_key==='all'&&row.event_kind==='page_view');
  const byDate=new Map(daily.map(row=>[row.occurred_on,row]));
  const dates=Array.from({length:days},(_,index)=>{const value=new Date(`${start}T00:00:00Z`);value.setUTCDate(value.getUTCDate()+index);return value.toISOString().slice(0,10);});
  const buckets=new Map<string,number>();
  for(const date of dates){const value=new Date(`${date}T00:00:00Z`);if(group==='week')value.setUTCDate(value.getUTCDate()-((value.getUTCDay()+6)%7));const key=group==='month'?date.slice(0,7):value.toISOString().slice(0,10);buckets.set(key,(buckets.get(key)??0)+Number(byDate.get(date)?.event_count??0));}
  const peak=Math.max(1,...buckets.values());
  return <main className={styles.page}><div className={styles.header}><div><Link href="/work">← 작업실</Link><h1>이용 통계</h1><p>공개 페이지에서 실제로 읽고 검색하고 재생한 기록입니다.</p></div><nav aria-label="기간 선택">{[7,30,90].map(value=><Link key={value} href={`/work/usage?days=${value}&group=${group}`} aria-current={days===value?'page':undefined}>최근 {value}일</Link>)}</nav></div>
    {errorText?<div role="alert" className={styles.error}>통계 연결을 확인하지 못했습니다. DB 변경 적용 상태를 확인해 주세요. <small>{errorText}</small></div>:<>
      <p className={styles.caption}>집계 기준: 한국시간 {start} ~ {end}. 기록 시작 이전의 값은 소급되지 않습니다. 특정 날짜에 기록이 없으면 0으로 표시합니다.</p>
      {table('메뉴별 조회','menu','page_view')}
      <section className={styles.panel}><h2>조회 추세</h2><nav aria-label="추세 집계 단위" className={styles.groupNav}>{[['day','일별'],['week','주별'],['month','월별']].map(([value,label])=><Link key={value} href={`/work/usage?days=${days}&group=${value}`} aria-current={group===value?'page':undefined}>{label}</Link>)}</nav><div className={styles.daily}>{[...buckets].map(([key,count])=><div key={key}><span>{key.slice(5)}</span><b style={{height:`${Math.max(3,Math.round(count/peak*100))}%`}} title={`${key}: ${count}회`}/><small>{count}</small></div>)}</div></section>
      <div className={styles.grid}>{table('국가별 법제 조문 열람','law_country','page_view')}{table('국가별 법제 비교','law_country','law_compare')}{table('국가별 동향 열람','trend_country','page_view')}{table('주제별 동향 열람','trend_topic','page_view')}{table('동향별 열람','trend','page_view')}{table('주간호별 조회','weekly_issue','weekly_open')}{table('팟캐스트별 조회','podcast','podcast_open')}{table('팟캐스트별 재생','podcast','podcast_play')}{table('동향 검색','menu','search')}{table('검색 결과 클릭','menu','result_click')}{table('검색 국가 필터','search_country','search')}{table('검색 주제 필터','search_topic','search')}{table('검색 기간 필터','search_period','search')}{table('자가진단 시작','menu','assessment_start')}{table('자가진단 완료','menu','assessment_complete')}{table('상담소 다운로드','menu','advisor_download')}</div>
      <p className={styles.caption}>한 자료가 여러 국가·주제에 속하면 각각 한 번씩 집계됩니다. 이 표들의 합계는 전체 조회 수와 다를 수 있습니다. 검색어 원문과 진단 답변은 수집하지 않습니다.</p>
    </>}
  </main>;
}
