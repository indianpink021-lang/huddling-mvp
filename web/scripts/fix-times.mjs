// 긴 영상의 장면 시각만 다시 묻는 스크립트 (S6 첫 측정에서 시각이 28.6%로 미통과해서 만듦)
// (docs/06_slices.md S6 '알아 둘 점', PRD 4장 '하나라도 못 미치면 그 부분의 방법을 고치고 다시 잰다')
//
// 실행: web 폴더에서  npm run mentions:times -- 수분크림
//
// 하는 일
// 1. 3분 넘는 영상에서 나온, 두 번째 확인을 통과한 언급만 고른다(지워진 영상은 뺀다).
// 2. 영상마다 Gemini(영상 단계 모델)에 한 번 묻는다.
//    - 그 영상의 제품 이름 목록을 주고, 제품 이야기가 시작되는 시각을 '분:초'로 답하게 한다.
//      (처음 분석 때는 '몇 초'를 숫자로 받았는데 많이 틀렸다)
//    - 영상 설명에 챕터 시각(예: 07:31 세라베이스)이 있으면 함께 주고, 맞는 챕터가 있으면 그 시각을 쓰게 한다.
// 3. 받은 시각이 영상 길이 안이면 start_seconds 를 바꾼다. 답이 없으면 그대로 둔다.
//
// 비밀 키, 유튜브 API 키, Gemini API 키는 .env.local 에서만 읽는다. 코드에 적지 않는다.

import { LONG_VIDEO_SECONDS, connect, fail, findCategory } from "./measure-lib.mjs";

const MODEL = "gemini-3.5-flash-lite"; // 05_decisions.md 2번: 영상을 보는 단계
const MAX_TRIES = 3; // 'Gemini가 바쁘다'(503) 답이면 다시 묻는 횟수. 429(하루 한도)는 다시 묻지 않는다
const REQUEST_TIMEOUT_MS = 300000; // 영상이라 한 번에 5분까지 기다린다
const WAIT_BETWEEN_REQUESTS_MS = 5000; // 1분에 15번 한도를 넘지 않게 쉰다

const geminiKey = process.env.GEMINI_API_KEY;
const youtubeKey = process.env.YOUTUBE_API_KEY;
if (!geminiKey) fail("환경 변수가 없어요. web/.env.local 에 GEMINI_API_KEY 가 있는지 확인해 주세요.");

const supabase = connect();
const category = await findCategory(supabase, process.argv[2], "mentions:times");
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// 1) 대상 언급 고르기
const { data: mentions, error } = await supabase
  .from("mentions")
  .select("id, raw_name, brand, product_name, start_seconds, video_id, videos!inner(title, duration_seconds, removed_at)")
  .eq("category_id", category.id)
  .eq("verified", true)
  .gt("videos.duration_seconds", LONG_VIDEO_SECONDS)
  .is("videos.removed_at", null)
  .order("id");
if (error) fail("언급을 읽지 못했어요:", error);

const byVideo = new Map();
for (const m of mentions) {
  if (!byVideo.has(m.video_id)) byVideo.set(m.video_id, { video: m.videos, mentions: [] });
  byVideo.get(m.video_id).mentions.push(m);
}
console.log(`[${category.name}] 시각을 다시 물을 영상 ${byVideo.size}개 · 언급 ${mentions.length}건`);
if (mentions.length === 0) process.exit(0);

// 2) 영상 설명에서 챕터 시각 줄만 고른다 (예: "07:31 세라베이스 크림")
const TIME_IN_LINE = /(^|\s|\()(\d{1,2}:)?\d{1,2}:\d{2}(\s|\)|$)/;
async function fetchChapters(videoId) {
  if (!youtubeKey) return [];
  const query = new URLSearchParams({ part: "snippet", id: videoId, key: youtubeKey });
  const res = await fetch(`https://www.googleapis.com/youtube/v3/videos?${query}`).catch(() => null);
  if (!res?.ok) return [];
  const body = await res.json();
  const description = body.items?.[0]?.snippet?.description ?? "";
  return description
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => TIME_IN_LINE.test(line))
    .slice(0, 60);
}

const clock = (s) => (s === null ? "없음" : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`);

// "7:31", "07:31", "1:02:03" → 초. 모양이 다르면 null
function toSeconds(text) {
  const match = String(text ?? "").trim().match(/^(?:(\d{1,2}):)?(\d{1,3}):(\d{2})$/);
  if (!match) return null;
  const [, h, m, s] = match;
  if (Number(s) > 59) return null;
  return Number(h ?? 0) * 3600 + Number(m) * 60 + Number(s);
}

function buildPrompt(items, chapters) {
  const lines = [
    "이 유튜브 영상에서 아래 다이소 제품 각각의 이야기가 처음 시작되는 시각을 알려 줘.",
    "- 시각은 영상 처음부터의 '분:초' 꼴로 적는다. 예: 7:31, 12:05 (1시간 넘으면 1:02:03)",
    "- 그 제품을 화면에 처음 보여 주거나 이름을 처음 말하며 소개를 시작하는 순간이다.",
    "- 영상에서 그 제품을 찾지 못하면 start 를 null 로 둔다. 짐작해서 지어내지 않는다.",
    "",
    "제품 목록 (번호: 영상에서 부른 이름 / 브랜드 제품 이름)",
    ...items.map((m, i) => `${i + 1}: ${m.raw_name} / ${[m.brand, m.product_name].filter(Boolean).join(" ")}`),
  ];
  if (chapters.length > 0) {
    lines.push(
      "",
      "아래는 영상 설명에 적힌 챕터 시각이다. 제품과 맞는 챕터가 있으면 그 시각을 쓴다.",
      "맞는 챕터가 없으면 영상을 보고 정한다.",
      ...chapters,
    );
  }
  return lines.join("\n");
}

const responseSchema = {
  type: "OBJECT",
  properties: {
    times: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          number: { type: "INTEGER" },
          start: { type: "STRING", nullable: true },
        },
        required: ["number", "start"],
      },
    },
  },
  required: ["times"],
};

async function askGemini(videoId, prompt) {
  const body = {
    contents: [{ parts: [{ file_data: { file_uri: `https://www.youtube.com/watch?v=${videoId}` } }, { text: prompt }] }],
    generationConfig: { responseMimeType: "application/json", responseSchema, temperature: 0 },
  };
  for (let attempt = 1; attempt <= MAX_TRIES; attempt++) {
    let res;
    let json = {};
    try {
      res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
        method: "POST",
        headers: { "x-goog-api-key": geminiKey, "content-type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
      json = await res.json().catch(() => ({}));
    } catch {
      res = null; // 시간 초과나 연결 오류
    }
    if (res?.ok) return { text: json.candidates?.[0]?.content?.parts?.[0]?.text ?? "" };
    // 429는 하루 한도를 다 쓴 경우라 다시 물어도 소용없고 횟수만 더 쓴다
    if (res && res.status !== 503) return { error: `Gemini 오류 (${res.status}): ${json.error?.message ?? "알 수 없음"}` };
    if (attempt === MAX_TRIES) break;
    const wait = 30000 * attempt;
    console.log(`    Gemini가 바빠요(${res ? res.status : "답 없음"}). ${wait / 1000}초 뒤 다시 물어요.`);
    await sleep(wait);
  }
  return { error: "Gemini 오류: 다시 물어도 답이 없어요" };
}

// 3) 영상마다 묻고 저장
let changed = 0;
let kept = 0;
let failedVideos = 0;
let index = 0;
for (const [videoId, { video, mentions: items }] of byVideo) {
  if (index++ > 0) await sleep(WAIT_BETWEEN_REQUESTS_MS);
  console.log(`- ${video.title} [${clock(video.duration_seconds)}]`);
  const chapters = await fetchChapters(videoId);
  if (chapters.length > 0) console.log(`    설명의 챕터 시각 ${chapters.length}줄을 함께 보냈어요`);

  const result = await askGemini(videoId, buildPrompt(items, chapters));
  if (result.error) {
    console.log(`    건너뜀: ${result.error}`);
    failedVideos++;
    if (result.error.includes("(429)")) break; // 하루 한도. 나머지도 실패하므로 멈춘다
    continue;
  }
  let answer;
  try {
    answer = JSON.parse(result.text);
  } catch {
    answer = null;
  }
  if (!Array.isArray(answer?.times)) {
    console.log("    건너뜀: 답이 정해진 모양이 아니에요.");
    failedVideos++;
    continue;
  }

  for (const [i, m] of items.entries()) {
    const found = answer.times.find((t) => t?.number === i + 1);
    const seconds = toSeconds(found?.start);
    if (seconds === null || seconds > video.duration_seconds) {
      console.log(`    ${m.id}번 ${m.raw_name}: 새 시각 못 받음 (그대로 ${clock(m.start_seconds)})`);
      kept++;
      continue;
    }
    if (seconds === m.start_seconds) {
      console.log(`    ${m.id}번 ${m.raw_name}: ${clock(seconds)} 그대로`);
      kept++;
      continue;
    }
    const { error: updateError } = await supabase.from("mentions").update({ start_seconds: seconds }).eq("id", m.id);
    if (updateError) fail("시각을 저장하지 못했어요:", updateError);
    console.log(`    ${m.id}번 ${m.raw_name}: ${clock(m.start_seconds)} → ${clock(seconds)}`);
    changed++;
  }
}

console.log(`\n바뀐 시각 ${changed}건 · 그대로 ${kept}건 · 실패한 영상 ${failedVideos}개`);
if (changed > 0) console.log("측정 표를 다시 뽑아 주세요: npm run measure:export -- " + category.name);
