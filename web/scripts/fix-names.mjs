// 확인된 언급의 제품 이름만 다시 묻는 스크립트 (S6 첫 측정에서 제품 이름이 93.3%로 미통과해서 만듦)
// (docs/06_slices.md S6, PRD 4장 '하나라도 못 미치면 그 부분의 방법을 고치고 다시 잰다')
//
// 실행: web 폴더에서  npm run mentions:names -- 수분크림
//       이어서        npm run products:group -- 수분크림   (이름이 바뀐 언급을 다시 묶는다)
//
// 왜 필요한가
// - 처음 분석(S2)은 협찬 후보 영상에만 제목·설명을 보냈다. 그래서 화면 글자만 보고 "Cure"처럼 적은 경우가 있었다.
// - 처음에는 '포장 글자를 먼저 읽으라'고 했더니, 영상 모델이 글자를 잘못 읽어 맞던 이름을 망가뜨렸다
//   (예: '히알' → 'ퟤ알'). 그래서 설명·제목에 적힌 정식 이름만 참고하게 바꿨다.
//
// 하는 일
// 1. 두 번째 확인을 통과한 언급만 영상별로 모은다(지워진 영상은 뺀다).
// 2. 영상마다 Gemini(영상 단계 모델)에 한 번, 영상 + 제목·설명 + 지금 이름 목록을 보내
//    제목·설명에 적힌 정식 이름(브랜드 / 제품 이름)을 받는다. 없으면 지금 이름 그대로.
// 3. 새 이름은 아래를 모두 지킬 때만 받아들인다(안전장치).
//    - 보통 한글·영문·숫자·기호로만 되어 있다(이상한 글자가 섞이면 버린다).
//    - 새 이름이 제목·설명에 실제로 적혀 있거나, 지금 이름이 너무 짧다(예: 'Cure Cure').
//    받아들인 언급만 brand, product_name 을 고치고 묶음 연결(product_id)을 푼다.
//    '영상에서 부른 이름'(raw_name)은 그대로 둔다.
// 4. 언급이 하나도 남지 않은 제품은 지운다(그 제품의 좋은 점·아쉬운 점도 함께 지워진다).
//
// 비밀 키, 유튜브 API 키, Gemini API 키는 .env.local 에서만 읽는다. 코드에 적지 않는다.

import { connect, fail, findCategory } from "./measure-lib.mjs";

const MODEL = "gemini-3.5-flash-lite"; // 05_decisions.md 2번: 영상을 보는 단계
const MAX_TRIES = 3; // 'Gemini가 바쁘다'(503) 답이면 다시 묻는 횟수. 429(하루 한도)는 다시 묻지 않는다
const REQUEST_TIMEOUT_MS = 300000;
const WAIT_BETWEEN_REQUESTS_MS = 5000; // 1분에 15번 한도를 넘지 않게 쉰다

const geminiKey = process.env.GEMINI_API_KEY;
const youtubeKey = process.env.YOUTUBE_API_KEY;
if (!geminiKey) fail("환경 변수가 없어요. web/.env.local 에 GEMINI_API_KEY 가 있는지 확인해 주세요.");

const supabase = connect();
const category = await findCategory(supabase, process.argv[2], "mentions:names");
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// 1) 대상 언급 고르기
const { data: mentions, error } = await supabase
  .from("mentions")
  .select("id, raw_name, brand, product_name, product_id, video_id, videos!inner(title, duration_seconds, removed_at)")
  .eq("category_id", category.id)
  .eq("verified", true)
  .is("videos.removed_at", null)
  .order("id");
if (error) fail("언급을 읽지 못했어요:", error);

const byVideo = new Map();
for (const m of mentions) {
  if (!byVideo.has(m.video_id)) byVideo.set(m.video_id, { video: m.videos, mentions: [] });
  byVideo.get(m.video_id).mentions.push(m);
}
const totalMinutes = Math.round([...byVideo.values()].reduce((s, v) => s + v.video.duration_seconds, 0) / 60);
console.log(`[${category.name}] 이름을 다시 물을 영상 ${byVideo.size}개(${totalMinutes}분) · 언급 ${mentions.length}건`);
if (mentions.length === 0) process.exit(0);

async function fetchDescription(videoId) {
  if (!youtubeKey) return "";
  const query = new URLSearchParams({ part: "snippet", id: videoId, key: youtubeKey });
  const res = await fetch(`https://www.googleapis.com/youtube/v3/videos?${query}`).catch(() => null);
  if (!res?.ok) return "";
  const body = await res.json();
  return body.items?.[0]?.snippet?.description ?? "";
}

const fullName = (brand, productName) => [brand, productName].filter(Boolean).join(" ");
const squash = (text) => text.replace(/\s+/g, "").toLowerCase();
// 보통 쓰는 글자: 완성형 한글, 영문, 숫자, 띄어쓰기와 몇 가지 기호
const PLAIN = /^[가-힣A-Za-z0-9 .,&+%'()\-/]+$/;
// 지금 이름이 너무 짧거나 브랜드와 제품 이름이 같으면(예: Cure / Cure) 고칠 만하다
const isWeak = (m) => squash(m.product_name).length <= 4 || (m.brand !== null && squash(m.brand) === squash(m.product_name));
const same = (a, b) => a.replace(/\s+/g, "").toLowerCase() === b.replace(/\s+/g, "").toLowerCase();

function buildPrompt(video, items, description) {
  return [
    "이 유튜브 영상에 나온 아래 다이소 제품 각각의 정식 이름을 알려 줘.",
    "- 아래 제목·설명에 그 제품의 정식 이름이 적혀 있으면 그 이름을 그대로 쓴다.",
    "- 제목·설명에 없으면 지금 적힌 이름을 그대로 둔다.",
    "- 화면 글자를 짐작해서 새 이름을 만들지 않는다.",
    "- brand: 브랜드 이름 (예: 바이 리얼베리어, 김정문 알로에). 모르면 빈 글자",
    "- product_name: 브랜드를 뺀 제품 이름 전체 (용량·가격은 빼고). 한 낱말로 줄이지 않는다.",
    "- 번호마다 하나씩 답한다.",
    "",
    "제품 목록 (번호: 영상에서 부른 이름 / 지금 적힌 브랜드 제품 이름)",
    ...items.map((m, i) => `${i + 1}: ${m.raw_name} / ${fullName(m.brand, m.product_name)}`),
    "",
    `제목: ${video.title}`,
    `설명: ${description.slice(0, 4000)}`,
  ].join("\n");
}

const responseSchema = {
  type: "OBJECT",
  properties: {
    names: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          number: { type: "INTEGER" },
          brand: { type: "STRING" },
          product_name: { type: "STRING" },
        },
        required: ["number", "brand", "product_name"],
      },
    },
  },
  required: ["names"],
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

// 2) 영상마다 묻고 바뀐 이름만 저장
let changed = 0;
let kept = 0;
let failedVideos = 0;
let index = 0;
for (const [videoId, { video, mentions: items }] of byVideo) {
  if (index++ > 0) await sleep(WAIT_BETWEEN_REQUESTS_MS);
  console.log(`- ${video.title}`);
  const description = await fetchDescription(videoId);
  const source = squash(`${video.title} ${description}`);
  const result = await askGemini(videoId, buildPrompt(video, items, description));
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
  if (!Array.isArray(answer?.names)) {
    console.log("    건너뜀: 답이 정해진 모양이 아니에요.");
    failedVideos++;
    continue;
  }

  for (const [i, m] of items.entries()) {
    const found = answer.names.find((n) => n?.number === i + 1);
    const brand = typeof found?.brand === "string" && found.brand.trim() !== "" ? found.brand.trim() : null;
    const productName = typeof found?.product_name === "string" ? found.product_name.trim() : "";
    const before = fullName(m.brand, m.product_name);
    const after = fullName(brand, productName);
    if (productName === "" || same(before, after)) {
      kept++;
      continue;
    }
    const plain = PLAIN.test(after);
    const inSource = source.includes(squash(productName)) && (brand === null || source.includes(squash(brand)));
    if (!plain || !(inSource || isWeak(m))) {
      const why = !plain ? "이상한 글자" : "제목·설명에 없는 이름";
      console.log(`    ${m.id}번: ${after} 은(는) 받지 않음 (${why}) → 그대로 ${before}`);
      kept++;
      continue;
    }
    const { error: updateError } = await supabase
      .from("mentions")
      .update({ brand, product_name: productName, product_id: null }) // 새 이름으로 다시 묶도록 연결을 푼다
      .eq("id", m.id);
    if (updateError) fail("이름을 저장하지 못했어요:", updateError);
    console.log(`    ${m.id}번: ${before} → ${after}`);
    changed++;
  }
}

// 3) 언급이 하나도 남지 않은 제품 지우기
let removedProducts = [];
if (changed > 0) {
  const { data: products, error: productsError } = await supabase
    .from("products")
    .select("id, display_name, mentions(id)")
    .eq("category_id", category.id);
  if (productsError) fail("제품을 읽지 못했어요:", productsError);
  removedProducts = products.filter((p) => p.mentions.length === 0);
  if (removedProducts.length > 0) {
    const { error: deleteError } = await supabase
      .from("products")
      .delete()
      .in(
        "id",
        removedProducts.map((p) => p.id),
      );
    if (deleteError) fail("빈 제품을 지우지 못했어요:", deleteError);
  }
}

console.log(`\n바뀐 이름 ${changed}건 · 그대로 ${kept}건 · 실패한 영상 ${failedVideos}개`);
if (removedProducts.length > 0) {
  console.log(`언급이 없어져 지운 제품 ${removedProducts.length}개: ${removedProducts.map((p) => p.display_name).join(", ")}`);
}
if (changed > 0) {
  console.log(`이어서 다시 묶어 주세요: npm run products:group -- ${category.name}`);
  console.log(`그다음 측정 표를 다시 뽑아 주세요: npm run measure:export -- ${category.name}`);
}
