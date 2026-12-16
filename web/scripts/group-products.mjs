// S4. 같은 제품끼리 묶는 스크립트 (docs/06_slices.md, 05_decisions.md 1번)
//
// 실행: web 폴더에서  npm run products:group -- 수분크림
//       (종류 이름 대신 주소 이름 moisture-cream 도 된다)
//
// 하는 일
// 1. 이 종류에서 '확인됨'이면서 아직 묶이지 않은 언급을 모은다.
// 2. 언급의 '브랜드 + 제품 이름'과 '영상에서 부른 이름' 목록을 Gemini(글만)에 한 번 보낸다.
//    이미 만든 제품이 있으면 그 목록도 함께 보내, 새 이름을 기존 제품에 붙이거나 새 제품을 만들게 한다.
// 3. AI는 같은 제품끼리 묶고 묶음마다 대표 이름을 정한다. 답은 정해진 모양(JSON)으로 받는다.
//    모든 이름이 정확히 한 묶음에 들어갔는지 확인한 뒤에만 저장한다. 아니면 아무것도 저장하지 않는다.
// 4. 묶음마다 products에 한 줄을 만들고, 언급마다 product_id를 적는다.
//    이미 묶인 언급은 건드리지 않는다.
//
// 비밀 키와 Gemini API 키는 .env.local 에서만 읽는다. 코드에 적지 않는다.

import https from "node:https";
import { createClient } from "@supabase/supabase-js";

const MODEL = "gemini-3.8-flash"; // 05_decisions.md 2번: 글만 다루는 단계, 하루 20번
const MAX_TRIES = 2; // 하루 20번 한도라서 바쁠 때(503)만 한 번 더 묻는다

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
  console.error("어느 종류인지 적어 주세요. 예: npm run products:group -- 수분크림");
  process.exit(1);
}

const supabase = createClient(url, secretKey, { auth: { persistSession: false } });
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const fail = (message, error) => {
  console.error(message, error?.message ?? "");
  process.exit(1);
};

// 1) 종류 찾기
const { data: category, error: categoryError } = await supabase
  .from("categories")
  .select("id, name")
  .or(`name.eq."${which}",slug.eq."${which}"`)
  .maybeSingle();

if (categoryError) fail("종류를 읽지 못했어요:", categoryError);
if (!category) {
  console.error(`'${which}' 종류가 없어요. 수분크림, 선크림, 클렌징폼, 트러블 스팟 케어 중에서 골라 주세요.`);
  process.exit(1);
}

// 2) 묶을 언급과 이미 만든 제품 읽기
const { data: pending, error: pendingError } = await supabase
  .from("mentions")
  .select("id, raw_name, brand, product_name, videos!inner(removed_at)")
  .eq("category_id", category.id)
  .eq("verified", true)
  .is("product_id", null)
  .is("videos.removed_at", null)
  .order("id");
if (pendingError) fail("묶을 언급을 읽지 못했어요:", pendingError);

console.log(`[${category.name}] 아직 묶이지 않은 확인된 언급 ${pending.length}건`);
if (pending.length === 0) {
  console.log("새로 묶을 언급이 없어요.");
  process.exit(0);
}

const { data: existing, error: existingError } = await supabase
  .from("products")
  .select("id, display_name, mentions(brand, product_name)")
  .eq("category_id", category.id)
  .order("id");
if (existingError) fail("이미 만든 제품을 읽지 못했어요:", existingError);

// 같은 '브랜드 + 제품 이름'은 한 항목으로 모아 AI에게 보낸다.
const labelOf = (m) => [m.brand, m.product_name].filter(Boolean).join(" ");
const items = []; // { label, rawNames: Set, mentionIds: [] }
const itemByLabel = new Map();
for (const m of pending) {
  const label = labelOf(m);
  if (!itemByLabel.has(label)) {
    const item = { label, rawNames: new Set(), mentionIds: [] };
    itemByLabel.set(label, item);
    items.push(item);
  }
  const item = itemByLabel.get(label);
  item.rawNames.add(m.raw_name);
  item.mentionIds.push(m.id);
}

// 3) Gemini에 묻기
const prompt = [
  `다음은 유튜브 영상들에서 뽑은 다이소 ${category.name} 이름 목록이다. 같은 제품끼리 묶고, 묶음마다 대표 이름을 정해 줘.`,
  "",
  "묶는 기준",
  "- 같은 제품: 브랜드와 제품 라인이 같다. 용량, 가격, 띄어쓰기, 영어/한글 표기, 줄임말, 받아쓰기 오타(예: 바이오리얼베리어 / 바이 리얼베리어) 차이는 무시한다.",
  "- 다른 제품: 브랜드가 다르거나, 같은 브랜드라도 다른 라인(예: 수딩 크림 / 토닝 크림, 수분크림 / SOS크림)이다.",
  "- 확실하지 않으면 묶지 말고 따로 둔다. 다른 제품을 하나로 묶는 것이 더 나쁜 실수다.",
  "",
  "대표 이름",
  "- '브랜드 + 제품 이름'으로, 목록에서 가장 정확해 보이는 표기를 고른다. 용량, 가격은 넣지 않는다.",
  "",
  "이미 만든 제품",
  "- 아래 '이미 만든 제품'과 같은 제품이면 existing_product_id에 그 번호를 적고, 새 제품이면 null.",
  "- 이미 만든 제품마다 묶음은 하나만 만든다.",
  "",
  "답",
  "- 목록의 모든 번호가 정확히 한 묶음에 들어가야 한다.",
  "",
  "이미 만든 제품:",
  ...(existing.length === 0
    ? ["(없음)"]
    : existing.map((p) => {
        const known = [...new Set(p.mentions.map(labelOf))].slice(0, 5).join(" / ");
        return `- 번호 ${p.id}: ${p.display_name}${known ? ` (묶인 이름: ${known})` : ""}`;
      })),
  "",
  "이름 목록:",
  ...items.map((item, i) => `${i}. ${item.label} (영상에서 부른 이름: ${[...item.rawNames].join(" / ")})`),
].join("\n");

const responseSchema = {
  type: "OBJECT",
  properties: {
    groups: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          display_name: { type: "STRING" },
          existing_product_id: { type: "INTEGER", nullable: true },
          items: { type: "ARRAY", items: { type: "INTEGER" } },
        },
        required: ["display_name", "existing_product_id", "items"],
      },
    },
  },
  required: ["groups"],
};

// 답 기다리기: 기본 fetch는 5분 안에 답이 시작되지 않으면 끊는다(2026-12-16 선크림에서 여러 번 끊김).
// 묶기는 언급을 한꺼번에 보내 답이 오래 걸릴 수 있어서, node:https로 10분까지 기다린다.
const ANSWER_TIMEOUT_MS = 10 * 60 * 1000;
function postJson(url, headers, body) {
  return new Promise((resolve, reject) => {
    const req = https.request(url, { method: "POST", headers }, (res) => {
      let data = "";
      res.setEncoding("utf8");
      res.on("data", (chunk) => (data += chunk));
      res.on("end", () => {
        let json = {};
        try {
          json = JSON.parse(data);
        } catch {
          // 오류 페이지처럼 JSON이 아닌 답은 빈 값으로 둔다
        }
        resolve({ status: res.statusCode ?? 0, json });
      });
    });
    req.setTimeout(ANSWER_TIMEOUT_MS, () => req.destroy(new Error("답이 10분 동안 오지 않았어요")));
    req.on("error", reject);
    req.end(body);
  });
}

// 하루 20번 한도를 아끼려고(2026-12-16 고침)
// - 바쁘다(503)는 답에만 한 번 더 묻는다(1분 뒤).
// - 한도 초과(429)는 다시 묻지 않고 바로 멈춘다. 다시 물어도 한도만 더 쓴다.
// - 시간 초과도 다시 묻지 않는다.
async function askGemini() {
  const body = JSON.stringify({
    contents: [{ parts: [{ text: prompt }] }],
    generationConfig: { responseMimeType: "application/json", responseSchema, temperature: 0 },
  });
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`;
  const headers = { "x-goog-api-key": geminiKey, "content-type": "application/json" };
  for (let attempt = 1; attempt <= MAX_TRIES; attempt++) {
    let res;
    try {
      res = await postJson(url, headers, body);
    } catch (e) {
      return { error: `Gemini에 묻지 못했어요: ${e.message}` };
    }
    const { status, json } = res;
    if (status >= 200 && status < 300) return { text: json.candidates?.[0]?.content?.parts?.[0]?.text ?? "" };
    if (status === 429) {
      return {
        error: `Gemini 한도 초과 (429): ${json.error?.message ?? "알 수 없음"}\n  하루 한도(20번)를 다 썼을 수 있어요. 한국 시간 오후 4~5시쯤 한도가 다시 채워진 뒤 돌려 주세요.`,
      };
    }
    if (status !== 503 || attempt === MAX_TRIES) {
      return { error: `Gemini 오류 (${status}): ${json.error?.message ?? "알 수 없음"}` };
    }
    console.log("Gemini가 바빠요(503). 1분 뒤 한 번 더 물어요.");
    await sleep(60000);
  }
  return { error: "Gemini 오류: 다시 물어도 답이 없어요" };
}

const result = await askGemini();
if (result.error) fail(`묶지 못했어요. ${result.error}`);

// 4) 답이 정해진 모양인지 확인하기 (하나라도 어긋나면 아무것도 저장하지 않는다)
function checkAnswer(text) {
  let answer;
  try {
    answer = JSON.parse(text);
  } catch {
    return "JSON이 아니에요";
  }
  if (!Array.isArray(answer?.groups) || answer.groups.length === 0) return "묶음 목록이 없어요";
  const existingIds = new Set(existing.map((p) => p.id));
  const usedExisting = new Set();
  const seen = new Set();
  for (const g of answer.groups) {
    if (typeof g?.display_name !== "string" || g.display_name.trim() === "") return "대표 이름이 비어 있어요";
    if (!Array.isArray(g.items) || g.items.length === 0) return "빈 묶음이 있어요";
    if (g.existing_product_id !== null && g.existing_product_id !== undefined) {
      if (!existingIds.has(g.existing_product_id)) return `없는 제품 번호(${g.existing_product_id})를 적었어요`;
      if (usedExisting.has(g.existing_product_id)) return `같은 제품 번호(${g.existing_product_id})로 묶음을 두 번 만들었어요`;
      usedExisting.add(g.existing_product_id);
    }
    for (const i of g.items) {
      if (!Number.isInteger(i) || i < 0 || i >= items.length) return `없는 이름 번호(${i})가 있어요`;
      if (seen.has(i)) return `이름 ${i}번이 두 묶음에 들어갔어요`;
      seen.add(i);
    }
  }
  if (seen.size !== items.length) return `묶음에 들어가지 않은 이름이 ${items.length - seen.size}개 있어요`;
  return answer.groups.map((g) => ({
    display_name: g.display_name.trim(),
    existing_product_id: g.existing_product_id ?? null,
    items: g.items,
  }));
}

const groups = checkAnswer(result.text);
if (typeof groups === "string") {
  fail(`답이 정해진 모양이 아니라서 아무것도 저장하지 않았어요 (${groups}). 다시 돌려 주세요.`);
}

// 5) 저장하기
let created = 0;
let attached = 0;
for (const g of groups) {
  let productId = g.existing_product_id;
  if (productId === null) {
    const { data, error } = await supabase
      .from("products")
      .insert({ category_id: category.id, display_name: g.display_name })
      .select("id")
      .single();
    if (error) fail("제품을 만들지 못했어요:", error);
    productId = data.id;
    created++;
  } else {
    attached++;
  }
  const mentionIds = g.items.flatMap((i) => items[i].mentionIds);
  const { error } = await supabase
    .from("mentions")
    .update({ product_id: productId })
    .in("id", mentionIds)
    .is("product_id", null); // 이미 묶인 언급은 건드리지 않는다
  if (error) fail("언급에 제품을 적지 못했어요:", error);
  const tag = g.existing_product_id === null ? "새 제품" : `기존 제품 ${productId}번에 붙임`;
  console.log(`- ${g.display_name} (${tag})`);
  for (const i of g.items) console.log(`    · ${items[i].label} [언급 ${items[i].mentionIds.length}건]`);
}

// 6) 결과 출력: 제품마다 유효한 언급이 있는 영상 수
const { data: stats, error: statsError } = await supabase
  .from("product_stats")
  .select("display_name, video_count, hidden_at")
  .eq("category_id", category.id)
  .is("hidden_at", null)
  .order("video_count", { ascending: false });
if (statsError) fail("제품별 영상 수를 읽지 못했어요:", statsError);

const multi = stats.filter((s) => s.video_count >= 2);
console.log("");
console.log(`새 제품 ${created}개 · 기존 제품에 붙인 묶음 ${attached}개 · 묶은 언급 ${pending.length}건`);
console.log(`[${category.name}] 묶인 제품 ${stats.length}개 · 그중 영상 2개 이상 ${multi.length}개`);
for (const s of multi) console.log(`  - ${s.display_name}: 영상 ${s.video_count}개`);
