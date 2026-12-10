// S1. 정해진 검색어로 영상을 찾아 두는 스크립트 (docs/06_slices.md, 05_decisions.md 2·6·13번)
//
// 실행: web 폴더에서  npm run videos:search -- 수분크림
//       (종류 이름 대신 주소 이름 moisture-cream 도 된다)
//
// 하는 일
// 1. 종류의 검색어 2개로 유튜브를 검색한다. 올라온 지 1년 안의 영상만 찾는다.
// 2. 두 검색 결과를 번갈아 합치고, 겹치는 영상은 하나로 친다.
// 3. 영상 정보(길이, 공개 여부, 유료 광고 표시, 설명)를 받아 공개 영상만 남긴다.
// 4. 종류마다 영상이 20개가 될 때까지만 새로 더한다. 이미 20개면 더하지 않는다.
// 5. 협찬 표시를 적는다. 판정은 유튜브 '유료 광고 포함' 표시로만 한다.
//    제목·설명의 정해진 낱말은 '후보'로만 적는다("광고 아님" 같은 문장에도 걸리기 때문. S2에서 AI가 판단).
// 6. 이미 찾아 둔 영상은 정보를 새로 받아 고친다(30일 안에 새로 받기).
// 7. 유튜브 API 사용량을 출력한다.
//
// 비밀 키와 유튜브 API 키는 .env.local 에서만 읽는다. 코드에 적지 않는다.

import { createClient } from "@supabase/supabase-js";

const MAX_VIDEOS_PER_CATEGORY = 20;
const SEARCH_RESULTS_PER_TERM = 50; // 검색 한 번에 받는 최대 수. 몇 개를 받든 검색 한 번은 100단위다.
const SPONSOR_WORDS = ["협찬", "광고", "유료 광고", "제품 제공", "지원받아", "#ad"];

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secretKey = process.env.SUPABASE_SECRET_KEY;
const youtubeKey = process.env.YOUTUBE_API_KEY;

if (!url || !secretKey || !youtubeKey) {
  console.error(
    "환경 변수가 없어요. web/.env.local 에 NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY, YOUTUBE_API_KEY 가 있는지 확인해 주세요.",
  );
  process.exit(1);
}

const which = process.argv[2];
if (!which) {
  console.error("어느 종류인지 적어 주세요. 예: npm run videos:search -- 수분크림");
  process.exit(1);
}

const supabase = createClient(url, secretKey, { auth: { persistSession: false } });

// 유튜브 API 사용량 (단위). 검색 1번 = 100, 영상 정보 1번(50개까지) = 1
let quotaUsed = 0;

async function youtube(path, params, cost) {
  const query = new URLSearchParams({ ...params, key: youtubeKey });
  const res = await fetch(`https://www.googleapis.com/youtube/v3/${path}?${query}`);
  quotaUsed += cost;
  const body = await res.json();
  if (!res.ok) {
    // 오류 내용에 키가 들어 있지 않도록 메시지만 보여 준다.
    throw new Error(`유튜브 API 오류 (${res.status}): ${body.error?.message ?? "알 수 없음"}`);
  }
  return body;
}

// "PT1H2M3S" 같은 길이 표기를 초로 바꾼다.
function durationToSeconds(iso) {
  const m = /^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(iso ?? "");
  if (!m) return 0;
  const [, d, h, min, s] = m.map((x) => Number(x ?? 0));
  return d * 86400 + h * 3600 + min * 60 + s;
}

// 유튜브 '유료 광고 포함' 표시가 있는지 (협찬 판정)
function hasPaidFlag(video) {
  return video.paidProductPlacementDetails?.hasPaidProductPlacement === true;
}

// 제목·설명에서 협찬 낱말을 찾는다 (판정 아님, 후보)
function sponsorWordHits(video) {
  const text = `${video.snippet.title}\n${video.snippet.description ?? ""}`.toLowerCase();
  return SPONSOR_WORDS.filter((w) => text.includes(w.toLowerCase()));
}

// 1) 종류 찾기
const { data: category, error: categoryError } = await supabase
  .from("categories")
  .select("id, slug, name, search_terms")
  .or(`name.eq."${which}",slug.eq."${which}"`)
  .maybeSingle();

if (categoryError) {
  console.error("종류를 읽지 못했어요:", categoryError.message);
  process.exit(1);
}
if (!category) {
  console.error(`'${which}' 종류가 없어요. 수분크림, 선크림, 클렌징폼, 트러블 스팟 케어 중에서 골라 주세요.`);
  process.exit(1);
}

console.log(`[${category.name}] 검색어: ${category.search_terms.join(" / ")}`);

// 2) 검색 (올라온 지 1년 안)
const oneYearAgo = new Date();
oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1);

const resultsPerTerm = [];
for (const term of category.search_terms) {
  const body = await youtube(
    "search",
    {
      part: "snippet",
      q: term,
      type: "video",
      maxResults: String(SEARCH_RESULTS_PER_TERM),
      publishedAfter: oneYearAgo.toISOString(),
      regionCode: "KR",
      relevanceLanguage: "ko",
      order: "relevance",
    },
    100,
  );
  const ids = (body.items ?? []).map((item) => item.id.videoId).filter(Boolean);
  console.log(`- '${term}' 검색 결과 ${ids.length}개`);
  resultsPerTerm.push(ids);
}

// 두 검색 결과를 번갈아 합친다. 한쪽 검색어 결과만 앞을 차지하지 않게 한다.
const candidateIds = [];
const longest = Math.max(...resultsPerTerm.map((ids) => ids.length));
for (let i = 0; i < longest; i++) {
  for (const ids of resultsPerTerm) {
    if (ids[i] && !candidateIds.includes(ids[i])) candidateIds.push(ids[i]);
  }
}

// 3) 이미 이 종류로 찾아 둔 영상
const { data: linked, error: linkedError } = await supabase
  .from("category_videos")
  .select("video_id")
  .eq("category_id", category.id);

if (linkedError) {
  console.error("찾아 둔 영상을 읽지 못했어요:", linkedError.message);
  process.exit(1);
}
const linkedIds = new Set(linked.map((row) => row.video_id));

// 4) 영상 정보 받기: 이미 찾아 둔 영상(새로 받기) + 새 후보
const idsToFetch = [...new Set([...linkedIds, ...candidateIds])];
const details = new Map();
for (let i = 0; i < idsToFetch.length; i += 50) {
  const chunk = idsToFetch.slice(i, i + 50);
  const body = await youtube(
    "videos",
    {
      part: "snippet,contentDetails,status,paidProductPlacementDetails",
      id: chunk.join(","),
      maxResults: "50",
    },
    1,
  );
  for (const item of body.items ?? []) details.set(item.id, item);
}

function isUsable(video) {
  return (
    video &&
    video.status?.privacyStatus === "public" &&
    video.snippet.liveBroadcastContent === "none" && // 생방송·예정 방송은 뺀다
    new Date(video.snippet.publishedAt) >= oneYearAgo
  );
}

function toRow(video) {
  const paid = hasPaidFlag(video);
  const words = sponsorWordHits(video);
  const thumbs = video.snippet.thumbnails ?? {};
  return {
    id: video.id,
    title: video.snippet.title,
    channel_title: video.snippet.channelTitle,
    duration_seconds: durationToSeconds(video.contentDetails?.duration),
    published_at: video.snippet.publishedAt,
    thumbnail_url: (thumbs.medium ?? thumbs.high ?? thumbs.default)?.url ?? null,
    sponsored: paid,
    sponsored_reason: paid ? "유료 광고 표시" : null,
    sponsor_word_hits: words.length > 0 ? words : null,
    last_checked_at: new Date().toISOString(),
  };
}

// 5) 새로 더할 영상 고르기 (종류마다 20개까지)
const room = Math.max(0, MAX_VIDEOS_PER_CATEGORY - linkedIds.size);
const newIds = candidateIds
  .filter((id) => !linkedIds.has(id) && isUsable(details.get(id)))
  .slice(0, room);

// 6) 저장: 이미 찾아 둔 영상(새로 받은 정보) + 새 영상
const now = new Date().toISOString();
const refreshRows = [...linkedIds].filter((id) => details.has(id)).map((id) => toRow(details.get(id)));
const goneIds = [...linkedIds].filter((id) => !details.has(id) || details.get(id).status?.privacyStatus !== "public");
const newRows = newIds.map((id) => toRow(details.get(id)));

const rows = [...refreshRows, ...newRows];
if (rows.length > 0) {
  const { error } = await supabase.from("videos").upsert(rows, { onConflict: "id" });
  if (error) {
    console.error("영상 정보를 저장하지 못했어요:", error.message);
    process.exit(1);
  }
}

if (goneIds.length > 0) {
  const { error } = await supabase
    .from("videos")
    .update({ removed_at: now })
    .in("id", goneIds)
    .is("removed_at", null);
  if (error) {
    console.error("사라진 영상을 표시하지 못했어요:", error.message);
    process.exit(1);
  }
}

if (newIds.length > 0) {
  const { error } = await supabase
    .from("category_videos")
    .upsert(
      newIds.map((video_id) => ({ category_id: category.id, video_id })),
      { onConflict: "category_id,video_id", ignoreDuplicates: true },
    );
  if (error) {
    console.error("종류와 영상을 잇지 못했어요:", error.message);
    process.exit(1);
  }
}

// 7) 결과 출력
const total = linkedIds.size + newIds.length;
const allRows = [...refreshRows, ...newRows];
const sponsoredRows = allRows.filter((r) => r.sponsored);
const wordRows = allRows.filter((r) => !r.sponsored && r.sponsor_word_hits);
console.log("");
console.log(`새로 더한 영상 ${newIds.length}개 · 정보를 새로 받은 영상 ${refreshRows.length}개 · 사라진 영상 ${goneIds.length}개`);
console.log(`이 종류에 찾아 둔 영상: ${total}개 (최대 ${MAX_VIDEOS_PER_CATEGORY}개)`);
console.log(`유료 광고 표시가 있는 영상(협찬): ${sponsoredRows.length}개`);
for (const r of sponsoredRows) console.log(`  - ${r.title}`);
console.log(`협찬 낱말만 있는 영상(후보, S2에서 AI가 판단): ${wordRows.length}개`);
for (const r of wordRows) console.log(`  - ${r.title} (${r.sponsor_word_hits.join(", ")})`);
console.log(`유튜브 API 사용량: ${quotaUsed}단위 (하루 무료 한도 10,000단위)`);
