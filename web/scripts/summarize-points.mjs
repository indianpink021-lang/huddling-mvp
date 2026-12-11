// S5. 제품마다 영상들이 공통으로 말한 좋은 점·아쉬운 점을 정리하는 스크립트
// (docs/06_slices.md, 05_decisions.md 7번, PRD 지킬 것 4번)
//
// 실행: web 폴더에서  npm run products:points -- 수분크림
//       바뀐 제품만:  npm run products:points -- 수분크림 --changed   (S13 주간 수집이 쓴다)
//       (종류 이름 대신 주소 이름 moisture-cream 도 된다)
//
// 하는 일
// 1. 영상 2개 이상에서 언급된 제품(숨기지 않은 것)을 고른다.
// 2. 제품마다 유효한 언급의 '좋다고 한 말', '아쉽다고 한 말'을 영상 번호와 함께 모아
//    Gemini(글만)에 한 번 보낸다.
// 3. AI는 같은 말끼리 묶어 문장을 만들고, 문장마다 그 말을 한 영상 번호 목록을 답한다.
// 4. 영상 수는 AI가 말한 숫자가 아니라 목록의 개수로 센다.
//    그 제품을 언급했고 실제로 그 종류(좋다/아쉽다)의 말을 한 영상만 센다.
//    2개 이상인 문장만, 좋은 점·아쉬운 점 각 3개까지 남긴다.
// 5. "영상에서 '~'라고 말해요" 꼴이 아니거나, 효능을 단정하는 낱말이 든 문장은 자동으로 뺀다.
// 6. 정리할 때 쓴 유효한 영상 목록을 products.points_video_ids 에 적는다.
//    --changed 를 붙이면 지금 유효한 영상 목록이 그것과 다른 제품만 다시 정리한다(새 영상·지워진 영상·1년 지난 영상).
// 7. 이 종류의 문장을 새로 만들어 바꾸고, 결과를 표 파일(web/out/points-{종류}.csv)로 뽑는다.
//
// 비밀 키와 Gemini API 키는 .env.local 에서만 읽는다. 코드에 적지 않는다.

import { mkdir, writeFile } from "node:fs/promises";
import { createClient } from "@supabase/supabase-js";

const MODEL = "gemini-3.8-flash"; // 05_decisions.md 2번: 글만 다루는 단계, 하루 20번
const MAX_TRIES = 3; // 하루 20번 한도라서 다시 묻는 횟수를 줄인다
const REQUEST_TIMEOUT_MS = 120000; // 한 번에 2분까지만 기다린다
const MIN_VIDEOS = 2; // 영상 2개 이상이 같은 말을 한 문장만
const MAX_PER_KIND = 3; // 좋은 점·아쉬운 점 각 3개까지

// 효능을 단정하는 낱말 (이 낱말이 들어간 문장은 뺀다). 05_decisions.md 7번, PRD 지킬 것 4번
const BANNED_WORDS = [
  "개선",
  "없어진",
  "없어져",
  "없어졌",
  "없애",
  "없앤",
  "사라진",
  "사라져",
  "사라졌",
  "치료",
  "완화",
  "치유",
  "효능",
  "예방",
  "재생",
  "회복",
  "낫는",
  "나았",
  "나아진",
  "나아져",
  "해결",
  "완벽",
  "100%",
];

// 문장 꼴: 영상에서 '~'라고 말해요 (따옴표 안 말이 받침으로 끝나면 '이라고'도 된다)
const SENTENCE_FORM = /^영상에서 '[^']+'(이)?라고 말해요\.?$/;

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
  console.error("어느 종류인지 적어 주세요. 예: npm run products:points -- 수분크림");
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
  .select("id, slug, name")
  .or(`name.eq."${which}",slug.eq."${which}"`)
  .maybeSingle();

if (categoryError) fail("종류를 읽지 못했어요:", categoryError);
if (!category) {
  console.error(`'${which}' 종류가 없어요. 수분크림, 선크림, 클렌징폼, 트러블 스팟 케어 중에서 골라 주세요.`);
  process.exit(1);
}

// 2) 영상 2개 이상에서 언급된 제품 고르기 (product_stats는 유효한 언급이 있는 영상만 센다)
const { data: products, error: productsError } = await supabase
  .from("product_stats")
  .select("product_id, display_name, video_count")
  .eq("category_id", category.id)
  .is("hidden_at", null)
  .gte("video_count", MIN_VIDEOS)
  .order("video_count", { ascending: false });
if (productsError) fail("제품을 읽지 못했어요:", productsError);

console.log(`[${category.name}] 영상 ${MIN_VIDEOS}개 이상에서 언급된 제품 ${products.length}개`);
if (products.length === 0) {
  console.log("정리할 제품이 없어요. 먼저 products:group 을 돌려 주세요.");
  process.exit(0);
}

// 3) 유효한 언급 읽기: 확인됨, 협찬 아님, 지워지지 않음, 올라온 지 1년 안
const oneYearAgo = new Date(Date.now() - 365 * 24 * 60 * 60 * 1000).toISOString();
const { data: mentions, error: mentionsError } = await supabase
  .from("mentions")
  .select("product_id, video_id, said_good, said_bad, videos!inner(removed_at, sponsored, published_at)")
  .in(
    "product_id",
    products.map((p) => p.product_id),
  )
  .eq("verified", true)
  .is("videos.removed_at", null)
  .eq("videos.sponsored", false)
  .gte("videos.published_at", oneYearAgo);
if (mentionsError) fail("언급을 읽지 못했어요:", mentionsError);

// --changed: 유효한 영상 목록이 지난 정리 때와 다른 제품만 고른다 (S13)
const onlyChanged = process.argv.slice(3).includes("--changed");
const currentIdsOf = (productId) =>
  [...new Set(mentions.filter((m) => m.product_id === productId).map((m) => m.video_id))].sort();
let targets = products;
if (onlyChanged) {
  const { data: stored, error: storedError } = await supabase
    .from("products")
    .select("id, points_video_ids")
    .in(
      "id",
      products.map((p) => p.product_id),
    );
  if (storedError) fail("지난 정리 때의 영상 목록을 읽지 못했어요:", storedError);
  const storedOf = new Map(stored.map((p) => [p.id, (p.points_video_ids ?? []).join(",")]));
  targets = products.filter((p) => storedOf.get(p.product_id) !== currentIdsOf(p.product_id).join(","));
  console.log(`영상 목록이 바뀐 제품 ${targets.length}개`);
  for (const p of targets) console.log(`  - ${p.display_name}`);
  if (targets.length === 0) {
    console.log("다시 정리할 제품이 없어요.");
    process.exit(0);
  }
}

// 제품마다 영상 번호(1, 2, 3 …)를 붙여 AI에게 준다. 유튜브 번호 대신 짧은 번호를 써서 잘못 옮길 일을 줄인다.
const productInfos = targets.map((p, productIndex) => {
  const videoIds = [];
  const said = new Map(); // 영상 번호 → { good: [], bad: [] }
  for (const m of mentions.filter((x) => x.product_id === p.product_id)) {
    if (!videoIds.includes(m.video_id)) {
      videoIds.push(m.video_id);
      said.set(m.video_id, { good: [], bad: [] });
    }
    said.get(m.video_id).good.push(...(m.said_good ?? []));
    said.get(m.video_id).bad.push(...(m.said_bad ?? []));
  }
  return { productIndex, ...p, videoIds, said };
});

// 4) Gemini에 묻기
const lines = [
  `다음은 유튜브 영상들이 다이소 ${category.name} 제품마다 좋다고 한 말, 아쉽다고 한 말이다.`,
  "제품마다 여러 영상이 공통으로 한 말을 찾아 문장으로 정리해 줘.",
  "",
  "규칙",
  "- 뜻이 같은 말끼리 묶어 문장 하나로 만든다. videos에는 그 말을 실제로 한 영상 번호만 모두 적는다.",
  "- 좋다고 한 말은 kind = good, 아쉽다고 한 말은 kind = bad. 서로 섞지 않는다.",
  "- 문장은 반드시 이 꼴로 쓴다: 영상에서 '짧은 말'이라고 말해요",
  "  예: 영상에서 '촉촉하다'라고 말해요 / 영상에서 '향이 강하다'라고 말해요",
  "- 따옴표 안에는 영상들이 한 말을 짧게 옮긴다. 영상에 없는 말을 지어내거나 부풀리지 않는다.",
  "- 효능을 단정하는 말(개선된다, 없어진다, 치료, 완화 등)은 쓰지 않는다.",
  "- 한 영상만 한 말도 적어도 된다(나중에 걸러낸다). 공통된 말이 없으면 points는 빈 목록.",
  "",
];
for (const info of productInfos) {
  lines.push(`제품 ${info.productIndex}: ${info.display_name}`);
  info.videoIds.forEach((videoId, i) => {
    const s = info.said.get(videoId);
    lines.push(`  영상 ${i + 1}`);
    lines.push(`    좋다고 한 말: ${s.good.length > 0 ? s.good.join(" / ") : "(없음)"}`);
    lines.push(`    아쉽다고 한 말: ${s.bad.length > 0 ? s.bad.join(" / ") : "(없음)"}`);
  });
  lines.push("");
}
const prompt = lines.join("\n");

const responseSchema = {
  type: "OBJECT",
  properties: {
    products: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          product: { type: "INTEGER" },
          points: {
            type: "ARRAY",
            items: {
              type: "OBJECT",
              properties: {
                kind: { type: "STRING", enum: ["good", "bad"] },
                sentence: { type: "STRING" },
                videos: { type: "ARRAY", items: { type: "INTEGER" } },
              },
              required: ["kind", "sentence", "videos"],
            },
          },
        },
        required: ["product", "points"],
      },
    },
  },
  required: ["products"],
};

async function askGemini() {
  const body = {
    contents: [{ parts: [{ text: prompt }] }],
    generationConfig: {
      responseMimeType: "application/json",
      responseSchema,
      temperature: 0,
      thinkingConfig: { thinkingLevel: "low" }, // 생각하는 양을 줄여 답이 빨리 오게 한다
    },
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
      res = null; // 2분 안에 답이 없거나 연결이 끊겼다 = 바쁜 것으로 보고 다시 묻는다
    }
    if (res?.ok) return { text: json.candidates?.[0]?.content?.parts?.[0]?.text ?? "" };
    const status = res ? res.status : "답 없음";
    // 429는 하루 한도를 다 쓴 경우라 다시 물어도 소용없고 횟수만 더 쓴다. 503(바쁨)·답 없음만 다시 묻는다.
    const busy = !res || res.status === 503;
    if (!busy || attempt === MAX_TRIES) {
      return { error: `Gemini 오류 (${status}): ${json.error?.message ?? "알 수 없음"}` };
    }
    const wait = 30000 * attempt;
    console.log(`Gemini가 바빠요(${status}). ${wait / 1000}초 뒤 다시 물어요.`);
    await sleep(wait);
  }
  return { error: "Gemini 오류: 다시 물어도 답이 없어요" };
}

const result = await askGemini();
if (result.error) fail(`정리하지 못했어요. ${result.error}`);

let answer;
try {
  answer = JSON.parse(result.text);
} catch {
  fail("답이 JSON이 아니라서 아무것도 저장하지 않았어요. 다시 돌려 주세요.");
}
if (!Array.isArray(answer?.products)) fail("답이 정해진 모양이 아니라서 아무것도 저장하지 않았어요. 다시 돌려 주세요.");

// 5) 문장 거르기
const kindName = { good: "좋은 점", bad: "아쉬운 점" };
const kept = new Map(); // product_id → [{ kind, sentence, videoIds }]
const dropped = [];

for (const info of productInfos) {
  const fromAi = answer.products.find((p) => p?.product === info.productIndex);
  const points = Array.isArray(fromAi?.points) ? fromAi.points : [];
  const candidates = { good: [], bad: [] };
  const seenSentences = new Set();

  for (const point of points) {
    const sentence = typeof point?.sentence === "string" ? point.sentence.trim() : "";
    const kind = point?.kind;
    if (!sentence || (kind !== "good" && kind !== "bad")) continue;
    const drop = (reason) => dropped.push({ product: info.display_name, kind, sentence, reason });

    if (!SENTENCE_FORM.test(sentence)) {
      drop("\"영상에서 '~'라고 말해요\" 꼴이 아님");
      continue;
    }
    const banned = BANNED_WORDS.find((word) => sentence.includes(word));
    if (banned) {
      drop(`효능 단정 낱말 '${banned}'`);
      continue;
    }
    if (seenSentences.has(sentence)) continue;

    // 영상 수는 목록의 개수로 센다. 그 종류의 말을 실제로 한 영상만 인정한다.
    const videoIds = [
      ...new Set(
        (Array.isArray(point.videos) ? point.videos : [])
          .filter((n) => Number.isInteger(n) && n >= 1 && n <= info.videoIds.length)
          .map((n) => info.videoIds[n - 1])
          .filter((videoId) => info.said.get(videoId)[kind].length > 0),
      ),
    ];
    if (videoIds.length < MIN_VIDEOS) {
      drop(`영상 ${videoIds.length}개뿐`);
      continue;
    }
    seenSentences.add(sentence);
    candidates[kind].push({ kind, sentence, videoIds });
  }

  const chosen = [];
  for (const kind of ["good", "bad"]) {
    const sorted = candidates[kind].sort((a, b) => b.videoIds.length - a.videoIds.length);
    for (const extra of sorted.slice(MAX_PER_KIND)) {
      dropped.push({ product: info.display_name, kind, sentence: extra.sentence, reason: `${kindName[kind]} ${MAX_PER_KIND}개 넘음` });
    }
    chosen.push(...sorted.slice(0, MAX_PER_KIND).map((p, i) => ({ ...p, position: i + 1 })));
  }
  kept.set(info.product_id, chosen);
}

// 6) 저장하기: 이 종류에서 정리한 제품의 문장을 새것으로 바꾼다
for (const info of productInfos) {
  const { error: deleteError } = await supabase.from("product_points").delete().eq("product_id", info.product_id);
  if (deleteError) fail("전에 만든 문장을 지우지 못했어요:", deleteError);

  for (const point of kept.get(info.product_id)) {
    const { data, error } = await supabase
      .from("product_points")
      .insert({ product_id: info.product_id, kind: point.kind, sentence: point.sentence, position: point.position })
      .select("id")
      .single();
    if (error) fail("문장을 저장하지 못했어요:", error);
    const { error: videosError } = await supabase
      .from("product_point_videos")
      .insert(point.videoIds.map((videoId) => ({ point_id: data.id, video_id: videoId })));
    if (videosError) fail("문장의 영상 목록을 저장하지 못했어요:", videosError);
  }

  // 이번 정리에 쓴 유효한 영상 목록을 적어 둔다 (S13: 다음 주에 바뀌었는지 비교)
  const { error: idsError } = await supabase
    .from("products")
    .update({ points_video_ids: currentIdsOf(info.product_id) })
    .eq("id", info.product_id);
  if (idsError) fail("정리에 쓴 영상 목록을 적지 못했어요:", idsError);
}

// 7) 표 파일로 뽑기 (DB에 저장된 것을 다시 읽어서 적는다)
const { data: saved, error: savedError } = await supabase
  .from("product_points")
  .select("product_id, kind, sentence, position, product_point_videos(video_id)")
  .in(
    "product_id",
    productInfos.map((p) => p.product_id),
  )
  .order("product_id")
  .order("kind", { ascending: false })
  .order("position");
if (savedError) fail("저장한 문장을 읽지 못했어요:", savedError);

const nameOf = new Map(productInfos.map((p) => [p.product_id, p.display_name]));
const csvCell = (value) => `"${String(value ?? "").replaceAll('"', '""')}"`;
const header = ["제품", "좋은 점/아쉬운 점", "순서", "문장", "영상 수", "영상 주소"];
const csv = [header.map(csvCell).join(",")];
for (const row of saved) {
  const videoIds = row.product_point_videos.map((v) => v.video_id);
  csv.push(
    [
      nameOf.get(row.product_id),
      kindName[row.kind],
      row.position,
      row.sentence,
      videoIds.length,
      videoIds.map((id) => `https://www.youtube.com/watch?v=${id}`).join(" "),
    ]
      .map(csvCell)
      .join(","),
  );
}
const outDir = new URL("../out/", import.meta.url);
await mkdir(outDir, { recursive: true });
await writeFile(new URL(`points-${category.slug}.csv`, outDir), "﻿" + csv.join("\n") + "\n", "utf8"); // 맨 앞 표시(BOM)가 있어야 엑셀에서 한글이 깨지지 않는다

// 8) 결과 출력
for (const info of productInfos) {
  const points = kept.get(info.product_id);
  console.log(`- ${info.display_name} (영상 ${info.video_count}개): 문장 ${points.length}개`);
  for (const p of points) console.log(`    [${kindName[p.kind]}] ${p.sentence} · 영상 ${p.videoIds.length}개`);
}
if (dropped.length > 0) {
  console.log("");
  console.log(`뺀 문장 ${dropped.length}개`);
  for (const d of dropped) console.log(`  · ${d.product} [${kindName[d.kind]}] ${d.sentence} → ${d.reason}`);
}
console.log("");
console.log(`저장한 문장 ${saved.length}개 · 표 파일: web/out/points-${category.slug}.csv`);
