// S13. 매주 새 영상을 모으고, 영상 정보를 새로 받는 주간 수집 스크립트
// (docs/06_slices.md, 05_decisions.md 2·13번, PRD 4장 '새 영상 찾기')
//
// 실행: web 폴더에서  npm run weekly
//
// 하는 일
// 1. 열린 종류마다 차례로 돌린다.
//    S1 영상 찾기 → S2 분석 → S3 확인 → S4 묶기 → S5 문장 정리(영상 목록이 바뀐 제품만)
//    - S2·S3는 아직 분석·확인하지 않은 영상만 보낸다. 그래서 두 번째에는 새로 분석하는 영상이 0개다.
//    - S1은 그 종류의 영상 정보를 새로 받고, 지워졌거나 비공개가 된 영상에 removed_at 을 적는다.
//    - 한 종류에서 단계가 실패하면 그 종류의 남은 단계는 건너뛰고 다음 종류로 간다.
// 2. 저장된 나머지 영상(닫힌 종류의 영상 등, 이번에 새로 받지 않은 것)도 유튜브 API로 정보를 새로 받는다.
//    지워졌거나 비공개가 된 영상은 removed_at 을 적는다.
// 3. 지워진 영상과 올라온 지 1년이 지난 영상의 언급은 S8·S9 보기가 저절로 뺀다(따로 지우지 않는다).
//    숨긴 제품(S12)은 다시 열지 않는다(S4가 숨긴 제품에도 새 언급을 붙이고, 보기는 숨긴 제품을 뺀다).
// 4. 마지막에 이번에 새로 분석한 영상 수를 알려 준다.
//
// 비밀 키와 API 키는 .env.local 에서만 읽는다. 코드에 적지 않는다.

import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";
import { toVideoRow } from "./youtube-lib.mjs";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secretKey = process.env.SUPABASE_SECRET_KEY;
const youtubeKey = process.env.YOUTUBE_API_KEY;
if (!url || !secretKey || !youtubeKey) {
  console.error(
    "환경 변수가 없어요. web/.env.local 에 NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY, YOUTUBE_API_KEY 가 있는지 확인해 주세요.",
  );
  process.exit(1);
}

const supabase = createClient(url, secretKey, { auth: { persistSession: false } });
const startedAt = new Date().toISOString();
const webDir = fileURLToPath(new URL("..", import.meta.url));

const STEPS = [
  ["S1 영상 찾기", "search-videos.mjs"],
  ["S2 분석", "analyze-videos.mjs"],
  ["S3 확인", "verify-mentions.mjs"],
  ["S4 묶기", "group-products.mjs"],
  ["S5 문장 정리(바뀐 제품만)", "summarize-points.mjs", "--changed"],
];

// 단계 스크립트를 이 스크립트와 같은 환경 변수로 돌린다. 출력은 그대로 보여 준다.
function runStep(file, args) {
  const result = spawnSync(process.execPath, [`scripts/${file}`, ...args], {
    cwd: webDir,
    env: process.env,
    stdio: "inherit",
  });
  return result.status === 0;
}

// 1) 열린 종류마다
const { data: categories, error: categoriesError } = await supabase
  .from("categories")
  .select("id, slug, name")
  .eq("is_open", true)
  .order("id");
if (categoriesError) {
  console.error("열린 종류를 읽지 못했어요:", categoriesError.message);
  process.exit(1);
}
console.log(`주간 수집 시작 · 열린 종류 ${categories.length}개: ${categories.map((c) => c.name).join(", ") || "없음"}`);

const failed = [];
for (const category of categories) {
  for (const [label, file, ...extra] of STEPS) {
    console.log(`\n===== [${category.name}] ${label} =====`);
    if (!runStep(file, [category.slug, ...extra])) {
      console.error(`[${category.name}] ${label}에서 멈췄어요. 이 종류의 남은 단계는 다음 주(또는 다시 돌릴 때) 이어서 해요.`);
      failed.push(`${category.name} · ${label}`);
      break;
    }
  }
}

// 2) 이번에 새로 받지 않은 나머지 영상도 정보를 새로 받는다 (05_decisions.md 13번: 저장한 영상은 모두 매주 새로 받기)
console.log("\n===== 나머지 영상 정보 새로 받기 =====");
let quotaUsed = 0;
const { data: stale, error: staleError } = await supabase
  .from("videos")
  .select("id, sponsored_reason, removed_at")
  .is("removed_at", null)
  .or(`last_checked_at.is.null,last_checked_at.lt.${startedAt}`);
if (staleError) {
  console.error("영상 목록을 읽지 못했어요:", staleError.message);
  process.exit(1);
}

const refreshed = [];
const gone = [];
for (let i = 0; i < stale.length; i += 50) {
  const chunk = stale.slice(i, i + 50);
  const query = new URLSearchParams({
    part: "snippet,contentDetails,status,paidProductPlacementDetails",
    id: chunk.map((v) => v.id).join(","),
    maxResults: "50",
    key: youtubeKey,
  });
  const res = await fetch(`https://www.googleapis.com/youtube/v3/videos?${query}`);
  quotaUsed += 1;
  const body = await res.json();
  if (!res.ok) {
    // 오류 내용에 키가 들어 있지 않도록 메시지만 보여 준다.
    console.error(`유튜브 API 오류 (${res.status}): ${body.error?.message ?? "알 수 없음"}`);
    process.exit(1);
  }
  const byId = new Map((body.items ?? []).map((item) => [item.id, item]));
  for (const stored of chunk) {
    const video = byId.get(stored.id);
    if (!video || video.status?.privacyStatus !== "public") gone.push(stored.id);
    else refreshed.push(toVideoRow(video, stored));
  }
}

if (refreshed.length > 0) {
  const { error } = await supabase.from("videos").upsert(refreshed, { onConflict: "id" });
  if (error) {
    console.error("영상 정보를 저장하지 못했어요:", error.message);
    process.exit(1);
  }
}
if (gone.length > 0) {
  const { error } = await supabase
    .from("videos")
    .update({ removed_at: new Date().toISOString() })
    .in("id", gone)
    .is("removed_at", null);
  if (error) {
    console.error("사라진 영상을 표시하지 못했어요:", error.message);
    process.exit(1);
  }
}
console.log(`정보를 새로 받은 영상 ${refreshed.length}개 · 사라진 영상 ${gone.length}개 · 유튜브 API ${quotaUsed}단위`);

// 3) 결과
const { count: analyzedNow, error: analyzedError } = await supabase
  .from("category_videos")
  .select("video_id", { count: "exact", head: true })
  .gte("analyzed_at", startedAt);
const { count: removedNow } = await supabase
  .from("videos")
  .select("id", { count: "exact", head: true })
  .gte("removed_at", startedAt);
if (analyzedError) console.error("새로 분석한 영상 수를 세지 못했어요:", analyzedError.message);

console.log("\n===== 주간 수집 결과 =====");
console.log(`새로 분석한 영상: ${analyzedNow ?? "?"}개`);
console.log(`이번에 지워짐·비공개로 표시한 영상: ${removedNow ?? "?"}개`);
if (failed.length > 0) {
  console.log(`멈춘 단계: ${failed.join(" / ")}`);
  process.exit(1);
}
console.log("모든 단계를 마쳤어요.");
