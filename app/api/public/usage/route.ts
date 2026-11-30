import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { publicUsageKeywords } from "../../../../lib/public-usage-keywords";

export const dynamic = "force-dynamic";
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const kinds = new Set(["page_view", "search", "result_click", "podcast_play", "weekly_open", "podcast_open", "law_compare", "assessment_start", "assessment_complete", "advisor_download"]);
const responseHeaders = { "Cache-Control": "no-store" };

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin !== new URL(request.url).origin) return NextResponse.json({ error: "Invalid origin" }, { status: 403, headers: responseHeaders });
  if (Number(request.headers.get("content-length") ?? 0) > 2048) return NextResponse.json({ error: "Too large" }, { status: 413, headers: responseHeaders });
  let body: Record<string, unknown>;
  try {
    const raw=await request.text();
    if(raw.length>2048)return NextResponse.json({error:"Too large"},{status:413,headers:responseHeaders});
    body=JSON.parse(raw);
    if(!body||typeof body!=="object"||Array.isArray(body))throw Error('Invalid body');
  } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400, headers: responseHeaders }); }
  const eventKind = body.eventKind;
  const path = body.path;
  if (typeof eventKind !== "string" || !kinds.has(eventKind) || typeof path !== "string" || !/^\/public(?:\/|$)/.test(path) || path.length > 160 || /[?#]/.test(path) || typeof body.eventId !== "string" || !uuid.test(body.eventId))
    return NextResponse.json({ error: "Invalid event" }, { status: 400, headers: responseHeaders });
  const stringField = (value: unknown, max: number) => value == null ? null : typeof value === "string" && value.length <= max ? value : undefined;
  const itemId = stringField(body.itemId, 80), country = stringField(body.country, 80), topic = stringField(body.topic, 64), period = stringField(body.period, 32);
  if ([itemId, country, topic, period].includes(undefined) || body.resultCount != null && (!Number.isInteger(body.resultCount) || Number(body.resultCount) < 0 || Number(body.resultCount) > 100000))
    return NextResponse.json({ error: "Invalid dimensions" }, { status: 400, headers: responseHeaders });
  if (eventKind === "search" && body.resultCount == null) return NextResponse.json({ error: "Missing result count" }, { status: 400, headers: responseHeaders });
  if (body.query != null && (eventKind !== 'search' || typeof body.query !== 'string' || body.query.length>200))
    return NextResponse.json({error:'Invalid search'},{status:400,headers:responseHeaders});
  const keywords=eventKind==='search'&&typeof body.query==='string'?publicUsageKeywords(body.query):[];
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return NextResponse.json({ error: "Usage unavailable" }, { status: 503, headers: responseHeaders });
  const cookieStore = await cookies();
  const stored = cookieStore.get("gt_visitor_id")?.value;
  const visitorId = stored && uuid.test(stored) ? stored : randomUUID();
  const db = createClient(url, key, { auth: { persistSession: false } });
  const { error } = await db.from("public_usage_events").insert({
    event_id: body.eventId, visitor_id: visitorId, event_kind: eventKind, page_path: path,
    item_id: itemId, filter_country: country, filter_topic: topic, filter_period: period,
    result_count: body.resultCount ?? null, search_keywords: keywords,
  });
  if (error && error.code !== "23505") return NextResponse.json({ error: "Usage unavailable" }, { status: 503, headers: responseHeaders });
  const response = new NextResponse(null, { status: 204, headers: responseHeaders });
  if (!stored || !uuid.test(stored)) response.cookies.set("gt_visitor_id", visitorId, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 365 });
  return response;
}
