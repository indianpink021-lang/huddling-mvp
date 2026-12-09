// S2. 운영자가 손으로 모은 후기를 reviews / review_bodies 표에 넣는 스크립트 (docs/slices.md)
//
// 실행: web 폴더에서  npm run import:reviews
//
// - 후기 목록은 data/reviews.csv 에서 읽는다.
//   칸: product_id, skin_type, written_at(YYYY-MM-DD), body, seller_badge
//   · product_id   : S1 제품 번호 (npm run seed:products 결과에 나온 번호)
//   · skin_type    : 판매처 화면에 적힌 피부 타입 이름 그대로
//   · body         : 후기 본문. 쉼표·줄바꿈이 있으면 큰따옴표("...")로 감싼다 (스프레드시트에서 CSV로 내보내면 알아서 된다)
//   · seller_badge : 체험단 등 판매처 표시. S3에서 쓰므로 지금은 저장하지 않는다
//   · 닉네임은 적지 않는다
// - 넣는 날 기준 최근 2년 안에 쓰인 후기만 넣는다.
// - 같은 후기(제품·작성일·피부 타입·본문이 같음)는 한 번만 들어간다.
// - 후기를 넣은 제품은 collected_at(수집 기준일)을 오늘로 적는다.
// - 비밀 키는 .env.local 의 SUPABASE_SECRET_KEY 에서만 읽는다. 코드에 적지 않는다.

import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const EXCERPT_LENGTH = 100;
const KEEP_YEARS = 2;

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secretKey = process.env.SUPABASE_SECRET_KEY;

if (!url || !secretKey) {
  console.error(
    "환경 변수가 없어요. web/.env.local 에 NEXT_PUBLIC_SUPABASE_URL 과 SUPABASE_SECRET_KEY 가 있는지 확인해 주세요.",
  );
  process.exit(1);
}

// ---------- CSV 읽기 (큰따옴표 안의 쉼표·줄바꿈 처리) ----------
function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = "";
  let inQuotes = false;
  const src = text.replace(/^﻿/, ""); // 엑셀이 붙이는 BOM 제거

  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += ch;
    }
  }
  if (cell !== "" || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ""));
}

// ---------- 날짜 ----------
// 한국 시간 기준 오늘 (YYYY-MM-DD)
const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Seoul" });
const cutoff = (() => {
  const [y, m, d] = today.split("-").map(Number);
  return `${y - KEEP_YEARS}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
})();

function isValidDate(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

// ---------- 표 읽기 ----------
const csvPath = new URL("../data/reviews.csv", import.meta.url);
const [header, ...dataRows] = parseCsv(await readFile(csvPath, "utf8"));
const columns = header.map((h) => h.trim());
for (const need of ["product_id", "skin_type", "written_at", "body"]) {
  if (!columns.includes(need)) {
    console.error(`reviews.csv 첫 줄에 '${need}' 칸이 없어요.`);
    process.exit(1);
  }
}

const supabase = createClient(url, secretKey, { auth: { persistSession: false } });

const { data: products, error: productError } = await supabase
  .from("products")
  .select("id, source_url");
if (productError) {
  console.error("제품 목록을 읽지 못했어요:", productError.message);
  process.exit(1);
}
const productUrl = new Map(products.map((p) => [String(p.id), p.source_url]));

// ---------- 줄마다 확인 ----------
const skipped = [];
const tooOld = [];
const reviews = []; // { row, body }
const seenKeys = new Set();

dataRows.forEach((cells, i) => {
  const line = i + 2; // 첫 줄은 칸 이름
  const r = Object.fromEntries(columns.map((c, j) => [c, (cells[j] ?? "").trim()]));

  if (!productUrl.has(r.product_id)) {
    skipped.push(`${line}번째 줄: 없는 제품 번호 '${r.product_id}'`);
    return;
  }
  if (!r.skin_type) {
    skipped.push(`${line}번째 줄: 피부 타입이 비어 있어요`);
    return;
  }
  if (!isValidDate(r.written_at)) {
    skipped.push(`${line}번째 줄: 작성일 '${r.written_at}'이 YYYY-MM-DD 모양이 아니에요`);
    return;
  }
  if (!r.body) {
    skipped.push(`${line}번째 줄: 본문이 비어 있어요`);
    return;
  }
  if (r.written_at < cutoff) {
    tooOld.push(line);
    return;
  }

  const key = createHash("sha256")
    .update([r.product_id, r.written_at, r.skin_type, r.body].join("|"))
    .digest("hex")
    .slice(0, 32);
  if (seenKeys.has(key)) {
    skipped.push(`${line}번째 줄: 표 안에 같은 후기가 이미 있어요`);
    return;
  }
  seenKeys.add(key);

  reviews.push({
    row: {
      product_id: Number(r.product_id),
      source_review_id: `manual-${key}`,
      skin_type: r.skin_type,
      excerpt: Array.from(r.body).slice(0, EXCERPT_LENGTH).join(""),
      written_at: r.written_at,
      source_url: productUrl.get(r.product_id),
      collected_at: today,
    },
    body: r.body,
  });
});

if (reviews.length === 0) {
  console.log("넣을 후기가 없어요. data/reviews.csv 를 채운 뒤 다시 실행해 주세요.");
  for (const s of skipped) console.log(`- 건너뜀 ${s}`);
  if (tooOld.length) console.log(`- 2년보다 오래된 후기 ${tooOld.length}건은 넣지 않았어요 (기준: ${cutoff} 이후)`);
  process.exit(0);
}

// ---------- 저장 ----------
// 이미 있는 후기(같은 고유 번호)는 건너뛰고, 새로 들어간 후기만 돌려받는다.
const { data: inserted, error: insertError } = await supabase
  .from("reviews")
  .upsert(
    reviews.map((r) => r.row),
    { onConflict: "source_review_id", ignoreDuplicates: true },
  )
  .select("id, source_review_id");

if (insertError) {
  console.error("후기를 넣지 못했어요:", insertError.message);
  process.exit(1);
}

const bodyByKey = new Map(reviews.map((r) => [r.row.source_review_id, r.body]));
if (inserted.length > 0) {
  const { error: bodyError } = await supabase.from("review_bodies").upsert(
    inserted.map((r) => ({ review_id: r.id, body: bodyByKey.get(r.source_review_id) })),
    { onConflict: "review_id" },
  );
  if (bodyError) {
    console.error("후기 본문을 넣지 못했어요:", bodyError.message);
    process.exit(1);
  }
}

// 후기를 넣은 제품의 수집 기준일을 오늘로
const productIds = [...new Set(reviews.map((r) => r.row.product_id))];
const { error: dateError } = await supabase
  .from("products")
  .update({ collected_at: today })
  .in("id", productIds);
if (dateError) {
  console.error("수집 기준일을 적지 못했어요:", dateError.message);
  process.exit(1);
}

// ---------- 결과 ----------
console.log(`표에서 읽은 후기 ${dataRows.length}건`);
console.log(`- 새로 넣음: ${inserted.length}건`);
console.log(`- 이미 있어서 건너뜀: ${reviews.length - inserted.length}건`);
if (tooOld.length) console.log(`- 2년보다 오래돼서 뺌: ${tooOld.length}건 (기준: ${cutoff} 이후)`);
for (const s of skipped) console.log(`- 건너뜀 ${s}`);
console.log(`수집 기준일 ${today}로 적은 제품: ${productIds.join(", ")}번`);
console.log(`표에 나온 피부 타입 이름: ${[...new Set(reviews.map((r) => r.row.skin_type))].join(", ")}`);
