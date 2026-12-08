// S1. 운영자가 고른 수분크림 10개를 products 표에 넣는 스크립트 (docs/slices.md)
//
// 실행: web 폴더에서  npm run seed:products
//
// - 제품 목록은 data/products.csv 에서 읽는다. (칸: name, brand, source_url, review_count_at_pick)
// - review_count_at_pick 은 고를 때 참고한 후기 수 메모라서 DB에는 넣지 않는다.
// - 같은 상품 주소(source_url)가 이미 있으면 새로 넣지 않고 이름·브랜드만 고친다.
// - 비밀 키는 .env.local 의 SUPABASE_SECRET_KEY 에서만 읽는다. 코드에 적지 않는다.

import { readFile } from "node:fs/promises";
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secretKey = process.env.SUPABASE_SECRET_KEY;

if (!url || !secretKey) {
  console.error(
    "환경 변수가 없어요. web/.env.local 에 NEXT_PUBLIC_SUPABASE_URL 과 SUPABASE_SECRET_KEY 가 있는지 확인해 주세요.",
  );
  process.exit(1);
}

const csvPath = new URL("../data/products.csv", import.meta.url);
const csv = await readFile(csvPath, "utf8");

const [headerLine, ...lines] = csv.trim().split(/\r?\n/);
const headers = headerLine.split(",").map((h) => h.trim());

const products = lines
  .filter((line) => line.trim() !== "")
  .map((line, i) => {
    const cells = line.split(",").map((c) => c.trim());
    const row = Object.fromEntries(headers.map((h, j) => [h, cells[j] ?? ""]));
    if (!row.name || !row.brand || !row.source_url) {
      throw new Error(`products.csv ${i + 2}번째 줄에 빈 칸이 있어요: ${line}`);
    }
    return { name: row.name, brand: row.brand, source_url: row.source_url };
  });

const supabase = createClient(url, secretKey, {
  auth: { persistSession: false },
});

const { data, error } = await supabase
  .from("products")
  .upsert(products, { onConflict: "source_url" })
  .select("id, name, brand");

if (error) {
  console.error("제품을 넣지 못했어요:", error.message);
  process.exit(1);
}

console.log(`제품 ${data.length}개를 넣었어요.`);
for (const p of data) console.log(`- [${p.id}] ${p.brand} ${p.name}`);
