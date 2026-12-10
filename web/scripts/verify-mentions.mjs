// S3. AI에게 다르게 다시 물어, 맞지 않는 언급을 빼는 스크립트 (docs/06_slices.md, 04_prd.md 4장 '결과가 맞는지 검토')
//
// 실행: web 폴더에서  npm run mentions:verify -- 수분크림
//       (종류 이름 대신 주소 이름 moisture-cream 도 된다)
//
// 하는 일
// 1. 아직 확인하지 않은 언급(verified가 비어 있음)이 있는 영상만 고른다.
// 2. 영상마다 Gemini에 영상을 다시 보내, 첫 답을 보여 주지 않고 다르게 묻는다.
//    "이 영상에 나오는 다이소 {종류}는 무엇인가?"
//    3분 넘는 영상은 첫 답의 시각만 알려 주고 "이 시각 앞뒤"를 보게 한다. 제품 이름은 알려 주지 않는다.
// 3. 두 번째 답을 받은 뒤에만, 두 이름 목록을 Gemini(글만)에 주고 같은 제품인지 비교하게 한다.
//    같은 제품이 두 번째 답에 있으면 verified = 참, 없으면 거짓.
// 4. 거짓이 된 언급을 표 파일(web/out/verify-false-{종류}.csv)로 뽑는다. 엑셀로 열 수 있다.
// 5. 영상을 한 번 더 보내므로 하루 8시간 분량에 함께 센다. 한 번에 보낼 길이 합계(기본 4시간)를 넘으면 멈춘다.
//
// 비밀 키와 Gemini API 키는 .env.local 에서만 읽는다. 코드에 적지 않는다.

import { mkdir, writeFile } from "node:fs/promises";
import { createClient } from "@supabase/supabase-js";

const MODEL = "gemini-3.5-flash-lite"; // 06_slices.md S3
const MAX_SECONDS_PER_RUN = 4 * 60 * 60;
const LONG_VIDEO_SECONDS = 180; // 3분 초과면 긴 영상 (05_decisions.md 3번)
const WAIT_BETWEEN_REQUESTS_MS = 5000; // 1분에 15번 한도를 넘지 않게 쉰다
const MAX_TRIES = 4;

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
  console.error("어느 종류인지 적어 주세요. 예: npm run mentions:verify -- 수분크림");
  process.exit(1);
}

const supabase = createClient(url, secretKey, { auth: { persistSession: false } });
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// 1) 종류 찾기
const { data: category, error: categoryError } = await supabase
  .from("categories")
  .select("id, slug, name")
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

// 2) 아직 확인하지 않은 언급을 영상별로 모으기
const { data: pending, error: pendingError } = await supabase
  .from("mentions")
  .select("id, video_id, raw_name, brand, product_name, start_seconds, videos!inner(id, title, duration_seconds, removed_at)")
  .eq("category_id", category.id)
  .is("verified", null)
  .is("videos.removed_at", null)
  .order("id");

if (pendingError) {
  console.error("확인할 언급을 읽지 못했어요:", pendingError.message);
  process.exit(1);
}

const byVideo = new Map();
for (const m of pending) {
  if (!byVideo.has(m.video_id)) byVideo.set(m.video_id, { video: m.videos, mentions: [] });
  byVideo.get(m.video_id).mentions.push(m);
}

console.log(`[${category.name}] 확인할 언급 ${pending.length}건 (영상 ${byVideo.size}개)`);

// 3) Gemini 묻기 (바쁘면 기다렸다 다시)
async function gemini(parts, responseSchema) {
  const body = {
    contents: [{ parts }],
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
      const text = json.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
      try {
        return { answer: JSON.parse(text) };
      } catch {
        return { error: "답이 정해진 모양이 아니에요" };
      }
    }
    const busy = res.status === 503 || res.status === 429;
    if (!busy || attempt === MAX_TRIES) {
      return { error: `Gemini 오류 (${res.status}): ${json.error?.message ?? "알 수 없음"}` };
    }
    const wait = 15000 * attempt;
    console.log(`    Gemini가 바빠요(${res.status}). ${wait / 1000}초 뒤 다시 물어요.`);
    await sleep(wait);
  }
  return { error: "Gemini 오류: 다시 물어도 답이 없어요" };
}

function formatTime(seconds) {
  return `${Math.floor(seconds / 60)}분 ${seconds % 60}초`;
}

// 두 번째 질문: 첫 답의 제품 이름은 보여 주지 않는다. 긴 영상은 시각만 알려 준다.
function secondQuestion(video, mentions) {
  const isLong = video.duration_seconds > LONG_VIDEO_SECONDS;
  const times = isLong
    ? [...new Set(mentions.map((m) => m.start_seconds).filter((s) => Number.isInteger(s)))].sort((a, b) => a - b)
    : [];
  const lines = [
    times.length > 0
      ? `이 영상의 다음 시각 앞뒤(각 시각의 30초 전부터 2분 뒤까지)에 나오는 다이소 ${category.name}는 무엇인가? 시각: ${times.map(formatTime).join(", ")}`
      : `이 영상에 나오는 다이소 ${category.name}는 무엇인가?`,
    "- 영상에서 실제로 말하거나 보여 준 다이소 제품만 적는다. 다이소가 아닌 곳의 제품은 적지 않는다.",
    `- ${category.name} 종류가 아닌 제품은 적지 않는다.`,
    "- 브랜드와 제품 이름을 영상에 나온 대로 적는다. 확실하지 않으면 적지 않는다.",
    "- 하나도 없으면 빈 목록.",
  ];
  return lines.join("\n");
}

const secondSchema = {
  type: "OBJECT",
  properties: {
    products: {
      type: "ARRAY",
      items: { type: "OBJECT", properties: { name: { type: "STRING" } }, required: ["name"] },
    },
  },
  required: ["products"],
};

const matchSchema = {
  type: "OBJECT",
  properties: {
    results: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: { index: { type: "INTEGER" }, same: { type: "BOOLEAN" } },
        required: ["index", "same"],
      },
    },
  },
  required: ["results"],
};

function mentionLabel(m) {
  return [m.brand, m.product_name].filter(Boolean).join(" ") || m.raw_name;
}

// 4) 영상마다 확인
let sentSeconds = 0;
let checkedVideos = 0;
let skipped = 0;
let trueCount = 0;
let falseCount = 0;
let stoppedForLimit = false;
const secondAnswers = new Map(); // 영상 번호 → 두 번째 답 이름들 (표 파일에 적는다)

let first = true;
for (const { video, mentions } of byVideo.values()) {
  if (sentSeconds + video.duration_seconds > MAX_SECONDS_PER_RUN) {
    stoppedForLimit = true;
    break;
  }
  if (!first) await sleep(WAIT_BETWEEN_REQUESTS_MS);
  first = false;

  console.log(`- ${video.title} [${video.duration_seconds}초] · 언급 ${mentions.length}건`);

  // ① 다르게 묻기 (영상을 다시 보낸다)
  sentSeconds += video.duration_seconds;
  const second = await gemini(
    [
      { file_data: { file_uri: `https://www.youtube.com/watch?v=${video.id}` } },
      { text: secondQuestion(video, mentions) },
    ],
    secondSchema,
  );
  if (second.error || !Array.isArray(second.answer?.products)) {
    console.log(`    건너뜀: ${second.error ?? "답이 정해진 모양이 아니에요"}. 다음에 다시 확인해요.`);
    skipped++;
    continue;
  }
  const secondNames = second.answer.products
    .map((p) => (typeof p?.name === "string" ? p.name.trim() : ""))
    .filter(Boolean);
  secondAnswers.set(video.id, secondNames);

  // ② 비교하기 (두 번째 답을 받은 뒤에만 두 목록을 함께 본다)
  let sameByIndex;
  if (secondNames.length === 0) {
    sameByIndex = mentions.map(() => false);
  } else {
    await sleep(WAIT_BETWEEN_REQUESTS_MS);
    const prompt = [
      "목록 A의 제품마다, 같은 제품이 목록 B에 있는지 판단해 줘.",
      "- 같은 제품: 브랜드와 제품 라인이 같다. 용량, 가격, 띄어쓰기, 영어/한글 표기, 줄임말 차이는 무시한다.",
      "- 다른 제품: 브랜드가 다르거나, 같은 브랜드라도 다른 라인의 제품이다.",
      "- 확실하지 않으면 same = false.",
      "- 목록 A의 모든 번호에 대해 답한다.",
      "",
      "목록 A:",
      ...mentions.map((m, i) => `${i}. ${mentionLabel(m)} (영상에서 부른 이름: ${m.raw_name})`),
      "",
      "목록 B:",
      ...secondNames.map((n) => `- ${n}`),
    ].join("\n");
    const match = await gemini([{ text: prompt }], matchSchema);
    const results = match.answer?.results;
    const valid =
      !match.error &&
      Array.isArray(results) &&
      mentions.every((_, i) => results.some((r) => r?.index === i && typeof r.same === "boolean"));
    if (!valid) {
      console.log(`    건너뜀: 비교 답이 정해진 모양이 아니에요${match.error ? ` (${match.error})` : ""}. 다음에 다시 확인해요.`);
      skipped++;
      continue;
    }
    sameByIndex = mentions.map((_, i) => results.find((r) => r.index === i).same);
  }

  // ③ 저장하기
  const trueIds = mentions.filter((_, i) => sameByIndex[i]).map((m) => m.id);
  const falseIds = mentions.filter((_, i) => !sameByIndex[i]).map((m) => m.id);
  for (const [ids, value] of [[trueIds, true], [falseIds, false]]) {
    if (ids.length === 0) continue;
    const { error } = await supabase.from("mentions").update({ verified: value }).in("id", ids);
    if (error) {
      console.error("확인 결과를 저장하지 못했어요:", error.message);
      process.exit(1);
    }
  }

  checkedVideos++;
  trueCount += trueIds.length;
  falseCount += falseIds.length;
  console.log(`    두 번째 답: ${secondNames.join(", ") || "없음"}`);
  mentions.forEach((m, i) => console.log(`    ${sameByIndex[i] ? "확인됨" : "빠짐  "} ${m.raw_name}`));
}

// 5) 거짓이 된 언급을 표 파일로 뽑기 (이 종류 전체)
const { data: falseRows, error: falseError } = await supabase
  .from("mentions")
  .select("id, video_id, raw_name, brand, product_name, start_seconds, videos!inner(title, removed_at)")
  .eq("category_id", category.id)
  .eq("verified", false)
  .is("videos.removed_at", null)
  .order("video_id");

if (falseError) {
  console.error("빠진 언급을 읽지 못했어요:", falseError.message);
  process.exit(1);
}

const csvCell = (value) => `"${String(value ?? "").replaceAll('"', '""')}"`;
const header = ["언급 번호", "영상 제목", "영상 주소", "영상에서 부른 이름(첫 답)", "브랜드 + 제품 이름(첫 답)", "두 번째 답(이번에 확인한 영상만)"];
const lines = [header.map(csvCell).join(",")];
for (const m of falseRows) {
  const link = `https://www.youtube.com/watch?v=${m.video_id}${Number.isInteger(m.start_seconds) ? `&t=${m.start_seconds}s` : ""}`;
  const second = secondAnswers.has(m.video_id) ? secondAnswers.get(m.video_id).join(" / ") || "없음" : "";
  lines.push([m.id, m.videos.title, link, m.raw_name, mentionLabel(m), second].map(csvCell).join(","));
}

// 이번에 확인한 영상이 없으면 두 번째 답 칸이 비게 되므로, 이미 있는 표 파일을 덮어쓰지 않는다.
const outDir = new URL("../out/", import.meta.url);
const outFile = new URL(`verify-false-${category.slug}.csv`, outDir);
if (checkedVideos > 0) {
  await mkdir(outDir, { recursive: true });
  await writeFile(outFile, "﻿" + lines.join("\n") + "\n", "utf8"); // 맨 앞 표시(BOM)가 있어야 엑셀에서 한글이 깨지지 않는다
}

// 6) 결과 출력
console.log("");
console.log(`확인한 영상 ${checkedVideos}개 · 확인됨 ${trueCount}건 · 빠짐 ${falseCount}건 · 건너뛴 영상 ${skipped}개`);
console.log(`이번에 Gemini에 다시 보낸 영상 길이: ${Math.round(sentSeconds / 60)}분 (하루 무료 한도 480분)`);
if (checkedVideos > 0) {
  console.log(`빠진 언급 ${falseRows.length}건을 표 파일로 뽑았어요: web/out/verify-false-${category.slug}.csv`);
} else {
  console.log(`이번에 확인한 영상이 없어서 표 파일은 그대로 뒀어요 (빠진 언급 지금 ${falseRows.length}건).`);
}
if (stoppedForLimit) {
  console.log(`한 번에 보낼 길이(${MAX_SECONDS_PER_RUN / 3600}시간)를 넘어서 멈췄어요. 남은 영상은 내일 다시 돌려 주세요.`);
}
if (skipped > 0) console.log("건너뛴 영상은 다음에 돌리면 다시 확인해요.");
