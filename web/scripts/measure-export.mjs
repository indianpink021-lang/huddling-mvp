// S6. 첫 측정용 표 뽑기 (docs/06_slices.md S6, PRD 4장, 05_decisions.md 1·5번)
//
// 실행: web 폴더에서  npm run measure:export -- 수분크림
//       적어 둔 표시를 모두 버리고 새로 뽑으려면  npm run measure:export -- 수분크림 --force
//
// 하는 일
// - 이 종류의 언급마다 한 줄씩 web/out/measure-{종류}.csv 로 뽑는다.
//   두 번째 확인에서 빠진 언급도 넣는다(자동 장치가 맞는 것을 너무 많이 버리지 않는지 보려고).
// - K가 O/X를 적을 빈칸 세 개: 이름 맞음, 묶기 맞음, 시각 맞음.
//   따질 필요가 없는 칸(빠진 언급의 묶기·시각, 3분 이하 영상의 시각)에는 '-'를 미리 넣는다.
// - 표 파일에는 영상 링크와 제품 이름만 있고 개인 정보는 없다. DB에는 넣지 않는다.
// - 이미 표 파일이 있으면 K가 적어 둔 O/X를 번호대로 옮겨 담는다(지우지 않으려고).
//   다만 다시 물어서 바뀐 칸은 표시를 비워 다시 보게 한다.
//   (장면 시각이 바뀌면 '시각 맞음', AI가 정한 이름이 바뀌면 '이름 맞음', 묶인 대표 이름이 바뀌면 '묶기 맞음')

import { mkdir, readFile, writeFile } from "node:fs/promises";
import {
  COLUMNS,
  LONG_VIDEO_SECONDS,
  NOT_APPLICABLE,
  VERIFIED_DROP,
  VERIFIED_PASS,
  connect,
  csvCell,
  fail,
  findCategory,
  measureFileLabel,
  measureFileUrl,
  parseCsv,
} from "./measure-lib.mjs";

const args = process.argv.slice(2);
const force = args.includes("--force");
const which = args.find((a) => a !== "--force");

const supabase = connect();
const category = await findCategory(supabase, which, "measure:export");

const fileUrl = measureFileUrl(category.slug);

// 이미 있는 표에서 적어 둔 표시 읽기 (번호 → 표시)
const previous = new Map();
if (!force) {
  const text = await readFile(fileUrl, "utf8").catch(() => null);
  if (text !== null) {
    const [header, ...body] = parseCsv(text.replace(/^\uFEFF/, ""));
    const at = (name) => header.findIndex((h) => h.trim() === name);
    const col = { id: at(COLUMNS.id), time: at(COLUMNS.time), aiName: at(COLUMNS.aiName), groupName: at(COLUMNS.groupName), nameOk: at(COLUMNS.nameOk), groupOk: at(COLUMNS.groupOk), timeOk: at(COLUMNS.timeOk) };
    if (Object.values(col).includes(-1)) fail("이미 있는 표의 칸 이름이 달라서 표시를 옮길 수 없어요. 칸 이름을 되돌리거나 --force 로 새로 뽑아 주세요.");
    for (const row of body) {
      previous.set(row[col.id].trim(), {
        time: row[col.time]?.trim() ?? "",
        aiName: row[col.aiName]?.trim() ?? "",
        groupName: row[col.groupName]?.trim() ?? "",
        nameOk: row[col.nameOk]?.trim() ?? "",
        groupOk: row[col.groupOk]?.trim() ?? "",
        timeOk: row[col.timeOk]?.trim() ?? "",
      });
    }
  }
}

// 언급과 영상, 묶인 제품 읽기 (지워진 영상은 뺀다)
const { data: mentions, error } = await supabase
  .from("mentions")
  .select(
    "id, raw_name, brand, product_name, start_seconds, verified, video_id, videos!inner(title, duration_seconds, removed_at), products(display_name)",
  )
  .eq("category_id", category.id)
  .is("videos.removed_at", null)
  .order("video_id")
  .order("id");
if (error) fail("언급을 읽지 못했어요:", error);
if (mentions.length === 0) fail("언급이 없어요. 먼저 videos:analyze 를 돌려 주세요.");

const unchecked = mentions.filter((m) => m.verified === null);
if (unchecked.length > 0) fail(`두 번째 확인을 안 한 언급이 ${unchecked.length}건 있어요. 먼저 mentions:verify 를 돌려 주세요.`);

const clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

let carried = 0;
let timeReset = 0;
let nameReset = 0;
let groupReset = 0;
const header = Object.values(COLUMNS);
const lines = [header.map(csvCell).join(",")];
for (const m of mentions) {
  const isLong = m.videos.duration_seconds > LONG_VIDEO_SECONDS;
  const hasTime = isLong && m.start_seconds !== null;
  const link = `https://www.youtube.com/watch?v=${m.video_id}${hasTime ? `&t=${m.start_seconds}s` : ""}`;
  const time = !isLong ? NOT_APPLICABLE : hasTime ? clock(m.start_seconds) : "시각 없음";
  const verified = m.verified ? VERIFIED_PASS : VERIFIED_DROP;
  const row = {
    id: m.id,
    title: m.videos.title,
    link,
    duration: m.videos.duration_seconds,
    time,
    rawName: m.raw_name,
    aiName: [m.brand, m.product_name].filter(Boolean).join(" "),
    groupName: m.products?.display_name ?? NOT_APPLICABLE,
    verified,
    nameOk: "",
    groupOk: m.verified ? "" : NOT_APPLICABLE,
    timeOk: m.verified && isLong ? "" : NOT_APPLICABLE,
  };
  // 적어 둔 표시 옮겨 담기 ('-' 칸은 새로 정한 대로 둔다)
  const old = previous.get(String(m.id));
  if (old) {
    carried++;
    if (row.nameOk === "") {
      if (old.aiName === row.aiName) row.nameOk = old.nameOk === NOT_APPLICABLE ? "" : old.nameOk;
      else if (old.nameOk !== "") nameReset++;
    }
    if (row.groupOk === "") {
      if (old.groupName === row.groupName) row.groupOk = old.groupOk === NOT_APPLICABLE ? "" : old.groupOk;
      else if (old.groupOk !== "") groupReset++;
    }
    if (row.timeOk === "") {
      if (old.time === time) row.timeOk = old.timeOk === NOT_APPLICABLE ? "" : old.timeOk;
      else if (old.timeOk !== "") timeReset++;
    }
  }
  lines.push(Object.keys(COLUMNS).map((key) => csvCell(row[key])).join(","));
}

await mkdir(new URL("../out/", import.meta.url), { recursive: true });
// 맨 앞 표시(BOM)가 있어야 엑셀에서 한글이 깨지지 않는다
await writeFile(fileUrl, "﻿" + lines.join("\n") + "\n", "utf8");

const verifiedCount = mentions.filter((m) => m.verified).length;
const longCount = mentions.filter((m) => m.verified && m.videos.duration_seconds > LONG_VIDEO_SECONDS).length;
console.log(`[${category.name}] 언급 ${mentions.length}건을 뽑았어요: ${measureFileLabel(category.slug)}`);
console.log(`- 두 번째 확인 통과 ${verifiedCount}건, 빠짐 ${mentions.length - verifiedCount}건`);
console.log(`- 시각을 잴 언급(3분 넘는 영상, 통과한 것) ${longCount}건`);
if (previous.size > 0) {
  console.log(`- 이미 있던 표에서 ${carried}줄의 표시를 옮겨 담았어요.`);
  console.log(`  바뀌어서 비운 칸: 이름 맞음 ${nameReset}개 · 묶기 맞음 ${groupReset}개 · 시각 맞음 ${timeReset}개`);
}
console.log("\n빈칸에 O(맞음) 또는 X(틀림)를 적고 저장한 뒤 npm run measure:score 를 돌려 주세요.");
console.log("- 이름 맞음: 영상에서 실제로 말한 다이소 제품인가");
console.log("- 묶기 맞음: 이 언급이 '묶인 대표 이름'과 같은 제품이고, 같은 제품이 다른 묶음에 나뉘지 않았는가");
console.log("- 시각 맞음: 링크의 시각 앞뒤 10초 안에 그 제품 이야기가 나오는가 ('시각 없음'이면 X)");
