// S2. 영상마다 AI로 다이소 제품 언급을 뽑는 스크립트 (docs/06_slices.md, 05_decisions.md 1·2·3·6번)
//
// 실행: web 폴더에서  npm run videos:analyze -- 수분크림
//       (종류 이름 대신 주소 이름 moisture-cream 도 된다)
//
// 하는 일
// 1. 이 종류로 아직 분석하지 않은 영상만 고른다(지워진 영상은 뺀다).
// 2. 영상마다 Gemini에 유튜브 링크를 넣고 묻는다.
//    - 이 종류의 다이소 제품마다: 영상에서 부른 이름, 브랜드, 제품 이름, 좋다고 한 말, 아쉽다고 한 말
//    - 3분 넘는 영상만: 그 제품 이야기가 시작되는 시각(초)
//    - 영상 안에 협찬·유료 광고 표시가 있는지
//    - 협찬 낱말 후보가 있는 영상은 제목·설명도 보내, "광고 아님" 같은 문장인지 판단하게 한다
// 3. 답이 정해진 모양(JSON)이 아니면 그 영상은 건너뛴다. 다음에 돌리면 다시 한다.
// 4. 한 번에 분석할 영상 길이 합계를 정해 두고(기본 4시간), 넘으면 멈춘다.
//    Gemini 무료 등급은 하루 유튜브 영상 8시간 분량까지라서, 남은 영상은 다음 날 이어서 돌린다.
//
// 비밀 키와 Gemini API 키는 .env.local 에서만 읽는다. 코드에 적지 않는다.

import { createClient } from "@supabase/supabase-js";

const MODEL = "gemini-3.5-flash-lite"; // 05_decisions.md 2번
const MAX_SECONDS_PER_RUN = 4 * 60 * 60; // 한 번에 보낼 영상 길이 합계 (하루 8시간의 절반)
const LONG_VIDEO_SECONDS = 180; // 3분 초과면 긴 영상 (05_decisions.md 3번)
const WAIT_BETWEEN_REQUESTS_MS = 5000; // 1분에 15번 한도를 넘지 않게 쉰다
const MAX_TRIES = 4; // 'Gemini가 바쁘다'(503·429) 답이면 다시 묻는 횟수

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secretKey = process.env.SUPABASE_SECRET_KEY;
const geminiKey = process.env.GEMINI_API_KEY;

if (!url || !secretKey || !geminiKey) {
  console.error(
    "환경 변수가 없어요. web/.env.local 에 NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY, GEMINI_API_KEY 가 있는지 확인해 주세요.",
  );
  process.exit(1);
}

const which = process.argv[2];
if (!which) {
  console.error("어느 종류인지 적어 주세요. 예: npm run videos:analyze -- 수분크림");
  process.exit(1);
}

const supabase = createClient(url, secretKey, { auth: { persistSession: false } });
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// 1) 종류 찾기
const { data: category, error: categoryError } = await supabase
  .from("categories")
  .select("id, name")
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

// 2) 아직 분석하지 않은 영상 고르기
const { data: pending, error: pendingError } = await supabase
  .from("category_videos")
  .select("video_id, videos!inner(id, title, duration_seconds, sponsor_word_hits, removed_at)")
  .eq("category_id", category.id)
  .is("analyzed_at", null)
  .is("videos.removed_at", null)
  .order("found_at");

if (pendingError) {
  console.error("분석할 영상을 읽지 못했어요:", pendingError.message);
  process.exit(1);
}

console.log(`[${category.name}] 아직 분석하지 않은 영상 ${pending.length}개`);
if (pending.length === 0) {
  console.log("새로 분석할 영상이 없어요.");
  process.exit(0);
}

// 3) Gemini에 보낼 질문과 답 모양
function buildPrompt(video, description) {
  const isLong = video.duration_seconds > LONG_VIDEO_SECONDS;
  const lines = [
    `이 유튜브 영상을 보고, 영상에서 말하거나 보여 준 "${category.name}" 종류의 다이소 제품만 모두 알려 줘.`,
    "- 다이소에서 파는 제품만 넣는다. 다이소가 아닌 곳(올리브영, 백화점 등) 제품은 넣지 않는다.",
    `- ${category.name} 종류가 아닌 제품(색조, 다른 종류의 기초 제품 등)은 넣지 않는다.`,
    "- raw_name: 영상에서 부른 이름 그대로",
    "- brand: 브랜드 이름. 모르면 빈 글자",
    "- product_name: 브랜드를 뺀 제품 이름",
    "- said_good / said_bad: 영상에서 그 제품을 좋다고 한 말 / 아쉽다고 한 말을 짧게. 없으면 빈 목록. 영상에 없는 말을 지어내지 않는다.",
    isLong
      ? "- start_seconds: 그 제품 이야기가 처음 시작되는 시각(영상 처음부터 몇 초)"
      : "- start_seconds: 짧은 영상이므로 항상 null",
    "- sponsored_in_video: 영상 화면이나 말에 협찬·유료 광고·제품 제공 표시가 있으면 true",
    "- 제품이 하나도 없으면 products는 빈 목록.",
  ];
  if (description !== null) {
    lines.push(
      "",
      "아래는 이 영상의 제목과 설명이다. 여기에 협찬·광고 표시가 있는지도 판단해 description_sponsored에 적어 줘.",
      '"광고 아님", "유료광고를 포함하지 않습니다", "내돈내산"처럼 협찬이 아니라고 밝힌 문장은 협찬이 아니다(false).',
      "",
      `제목: ${video.title}`,
      `설명: ${description.slice(0, 4000)}`,
    );
  }
  return lines.join("\n");
}

const responseSchema = {
  type: "OBJECT",
  properties: {
    products: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          raw_name: { type: "STRING" },
          brand: { type: "STRING" },
          product_name: { type: "STRING" },
          said_good: { type: "ARRAY", items: { type: "STRING" } },
          said_bad: { type: "ARRAY", items: { type: "STRING" } },
          start_seconds: { type: "INTEGER", nullable: true },
        },
        required: ["raw_name", "brand", "product_name", "said_good", "said_bad", "start_seconds"],
      },
    },
    sponsored_in_video: { type: "BOOLEAN" },
    description_sponsored: { type: "BOOLEAN", nullable: true },
  },
  required: ["products", "sponsored_in_video"],
};

// 답이 정해진 모양인지 확인한다. 아니면 null
function parseAnswer(text, video) {
  let answer;
  try {
    answer = JSON.parse(text);
  } catch {
    return null;
  }
  if (!answer || !Array.isArray(answer.products) || typeof answer.sponsored_in_video !== "boolean") return null;
  const isLong = video.duration_seconds > LONG_VIDEO_SECONDS;
  const products = [];
  for (const p of answer.products) {
    const isText = (x) => typeof x === "string";
    const isTextList = (x) => Array.isArray(x) && x.every(isText);
    if (!p || !isText(p.raw_name) || !isText(p.product_name) || !isTextList(p.said_good) || !isTextList(p.said_bad)) {
      return null;
    }
    if (p.raw_name.trim() === "" || p.product_name.trim() === "") return null;
    let start = Number.isInteger(p.start_seconds) ? p.start_seconds : null;
    // 짧은 영상은 시각을 쓰지 않고, 영상 길이를 넘는 시각은 버린다.
    if (!isLong || start === null || start < 0 || start > video.duration_seconds) start = null;
    products.push({
      raw_name: p.raw_name.trim(),
      brand: isText(p.brand) && p.brand.trim() !== "" ? p.brand.trim() : null,
      product_name: p.product_name.trim(),
      said_good: p.said_good.map((s) => s.trim()).filter(Boolean),
      said_bad: p.said_bad.map((s) => s.trim()).filter(Boolean),
      start_seconds: start,
    });
  }
  return {
    products,
    sponsored_in_video: answer.sponsored_in_video,
    description_sponsored: answer.description_sponsored === true,
  };
}

// 유튜브 설명은 저장하지 않으므로, 후보 영상만 그때 유튜브 API에서 받아 온다.
async function fetchDescription(videoId) {
  const key = process.env.YOUTUBE_API_KEY;
  if (!key) return "";
  const query = new URLSearchParams({ part: "snippet", id: videoId, key });
  const res = await fetch(`https://www.googleapis.com/youtube/v3/videos?${query}`);
  if (!res.ok) return "";
  const body = await res.json();
  return body.items?.[0]?.snippet?.description ?? "";
}

async function askGemini(video, description) {
  const body = {
    contents: [
      {
        parts: [
          { file_data: { file_uri: `https://www.youtube.com/watch?v=${video.id}` } },
          { text: buildPrompt(video, description) },
        ],
      },
    ],
    generationConfig: { responseMimeType: "application/json", responseSchema, temperature: 0 },
  };
  for (let attempt = 1; attempt <= MAX_TRIES; attempt++) {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`,
      {
        method: "POST",
        headers: { "x-goog-api-key": geminiKey, "content-type": "application/json" },
        body: JSON.stringify(body),
      },
    );
    const json = await res.json().catch(() => ({}));
    if (res.ok) {
      return { text: json.candidates?.[0]?.content?.parts?.[0]?.text ?? "", tokens: json.usageMetadata?.totalTokenCount ?? 0 };
    }
    const busy = res.status === 503 || res.status === 429;
    if (!busy || attempt === MAX_TRIES) {
      // 오류 내용에 키가 들어 있지 않도록 메시지만 보여 준다.
      return { error: `Gemini 오류 (${res.status}): ${json.error?.message ?? "알 수 없음"}` };
    }
    const wait = 15000 * attempt;
    console.log(`    Gemini가 바빠요(${res.status}). ${wait / 1000}초 뒤 다시 물어요.`);
    await sleep(wait);
  }
  return { error: "Gemini 오류: 다시 물어도 답이 없어요" };
}

// 4) 영상마다 분석
let sentSeconds = 0;
let analyzed = 0;
let skipped = 0;
let mentionCount = 0;
let totalTokens = 0;
let stoppedForLimit = false;

for (const [index, row] of pending.entries()) {
  const video = row.videos;
  if (sentSeconds + video.duration_seconds > MAX_SECONDS_PER_RUN) {
    stoppedForLimit = true;
    break;
  }
  if (index > 0) await sleep(WAIT_BETWEEN_REQUESTS_MS);

  console.log(`- (${index + 1}/${pending.length}) ${video.title} [${video.duration_seconds}초]`);
  const isCandidate = Array.isArray(video.sponsor_word_hits) && video.sponsor_word_hits.length > 0;
  const description = isCandidate ? await fetchDescription(video.id) : null;

  sentSeconds += video.duration_seconds;
  const result = await askGemini(video, description);
  if (result.error) {
    console.log(`    건너뜀: ${result.error}`);
    skipped++;
    continue;
  }
  totalTokens += result.tokens;

  const answer = parseAnswer(result.text, video);
  if (!answer) {
    console.log("    건너뜀: 답이 정해진 모양이 아니에요. 다음에 다시 분석해요.");
    skipped++;
    continue;
  }

  // 같은 영상을 다시 넣어도 언급이 두 번 생기지 않게, 이 종류·영상의 언급을 먼저 지우고 넣는다.
  const { error: deleteError } = await supabase
    .from("mentions")
    .delete()
    .eq("category_id", category.id)
    .eq("video_id", video.id);
  if (deleteError) {
    console.error("언급을 정리하지 못했어요:", deleteError.message);
    process.exit(1);
  }

  if (answer.products.length > 0) {
    const { error: insertError } = await supabase.from("mentions").insert(
      answer.products.map((p) => ({
        category_id: category.id,
        video_id: video.id,
        ...p,
        sponsored_in_video: answer.sponsored_in_video,
      })),
    );
    if (insertError) {
      console.error("언급을 저장하지 못했어요:", insertError.message);
      process.exit(1);
    }
  }

  // AI가 협찬이라고 판단하면 영상에 적는다 (05_decisions.md 6번)
  const aiSponsored = answer.sponsored_in_video || (isCandidate && answer.description_sponsored);
  if (aiSponsored) {
    const { error } = await supabase
      .from("videos")
      .update({ sponsored: true, sponsored_reason: "AI 판단" })
      .eq("id", video.id)
      .eq("sponsored", false);
    if (error) {
      console.error("협찬 표시를 저장하지 못했어요:", error.message);
      process.exit(1);
    }
  }

  const { error: doneError } = await supabase
    .from("category_videos")
    .update({ analyzed_at: new Date().toISOString() })
    .eq("category_id", category.id)
    .eq("video_id", video.id);
  if (doneError) {
    console.error("분석한 날을 저장하지 못했어요:", doneError.message);
    process.exit(1);
  }

  analyzed++;
  mentionCount += answer.products.length;
  const names = answer.products.map((p) => p.raw_name).join(", ") || "없음";
  const sponsorNote = aiSponsored ? " · AI가 협찬으로 판단" : isCandidate ? " · 후보였지만 협찬 아님" : "";
  console.log(`    언급 ${answer.products.length}건: ${names}${sponsorNote}`);
}

// 5) 결과 출력
console.log("");
console.log(`분석한 영상 ${analyzed}개 · 새 언급 ${mentionCount}건 · 건너뛴 영상 ${skipped}개`);
console.log(`이번에 Gemini에 보낸 영상 길이: ${Math.round(sentSeconds / 60)}분 (하루 무료 한도 480분) · 토큰 ${totalTokens.toLocaleString()}`);
if (stoppedForLimit) {
  console.log(`한 번에 보낼 길이(${MAX_SECONDS_PER_RUN / 3600}시간)를 넘어서 멈췄어요. 남은 영상은 내일 다시 돌려 주세요.`);
}
if (skipped > 0) console.log("건너뛴 영상은 다음에 돌리면 다시 분석해요.");
