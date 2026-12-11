// S6. 첫 측정 스크립트 3개(measure-export, measure-score, category-open)가 함께 쓰는 것
// (docs/06_slices.md S6, PRD 4장 '사람 손을 빼는 순서', 05_decisions.md 1·5번)
//
// 비밀 키는 .env.local 에서만 읽는다. 코드에 적지 않는다.

import { readFile } from "node:fs/promises";
import { createClient } from "@supabase/supabase-js";

export const PASS_RATE = 0.95; // 세 가지 모두 95% 이상이면 통과 (PRD 4장, 가정)
export const LONG_VIDEO_SECONDS = 180; // 3분 넘는 영상만 장면 시각을 잰다 (05_decisions.md 3번)

// 표 칸 이름. 뽑을 때와 읽을 때 같은 이름을 쓴다.
export const COLUMNS = {
  id: "번호",
  title: "영상 제목",
  link: "영상 링크",
  duration: "영상 길이(초)",
  time: "장면 시각",
  rawName: "부른 이름",
  aiName: "AI가 정한 이름",
  groupName: "묶인 대표 이름",
  verified: "두 번째 확인",
  nameOk: "이름 맞음",
  groupOk: "묶기 맞음",
  timeOk: "시각 맞음",
};

export const VERIFIED_PASS = "통과";
export const VERIFIED_DROP = "빠짐";
export const NOT_APPLICABLE = "-";

export const fail = (message, error) => {
  console.error(message, error?.message ?? "");
  process.exit(1);
};

export function connect() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secretKey = process.env.SUPABASE_SECRET_KEY;
  if (!url || !secretKey) {
    fail("환경 변수가 없어요. web/.env.local 에 NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY 가 있는지 확인해 주세요.");
  }
  return createClient(url, secretKey, { auth: { persistSession: false } });
}

export async function findCategory(supabase, which, command) {
  if (!which) fail(`어느 종류인지 적어 주세요. 예: npm run ${command} -- 수분크림`);
  const { data, error } = await supabase
    .from("categories")
    .select("id, slug, name, is_open")
    .or(`name.eq."${which}",slug.eq."${which}"`)
    .maybeSingle();
  if (error) fail("종류를 읽지 못했어요:", error);
  if (!data) fail(`'${which}' 종류가 없어요. 수분크림, 선크림, 클렌징폼, 트러블 스팟 케어 중에서 골라 주세요.`);
  return data;
}

export const measureFileUrl = (slug) => new URL(`../out/measure-${slug}.csv`, import.meta.url);
export const measureFileLabel = (slug) => `web/out/measure-${slug}.csv`;

// ---- 표 파일(CSV) ----------------------------------------------------------

export const csvCell = (value) => `"${String(value ?? "").replaceAll('"', '""')}"`;

// 따옴표로 감싼 칸(안에 쉼표·줄바꿈이 있어도 됨)까지 읽는다.
export function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        quoted = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      quoted = true;
    } else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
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

// K가 적은 표시를 맞음(true) / 틀림(false) / 해당 없음("na") / 빈칸(null)으로 읽는다.
function readMark(value) {
  const v = String(value ?? "").trim().toLowerCase();
  if (v === "") return null;
  if (v === NOT_APPLICABLE) return "na";
  if (["o", "○", "◯", "맞음", "y", "yes", "1", "true"].includes(v)) return true;
  if (["x", "×", "✕", "틀림", "n", "no", "0", "false"].includes(v)) return false;
  return undefined; // 알 수 없는 표시
}

// ---- 계산 ------------------------------------------------------------------

// 표 파일을 읽어 세 가지 비율과 통과 여부를 계산한다.
export async function scoreMeasureFile(slug) {
  let text;
  try {
    text = await readFile(measureFileUrl(slug), "utf8");
  } catch {
    fail(`표 파일이 없어요: ${measureFileLabel(slug)}\n먼저 npm run measure:export 로 뽑고 빈칸을 채워 주세요.`);
  }
  const [header, ...body] = parseCsv(text.replace(/^﻿/, ""));
  const index = {};
  for (const [key, name] of Object.entries(COLUMNS)) {
    const at = header.findIndex((h) => h.trim() === name);
    if (at === -1) fail(`표 파일에 '${name}' 칸이 없어요. 칸 이름을 바꾸지 말아 주세요.`);
    index[key] = at;
  }

  // 세 가지 + 두 번째 확인에서 빠졌지만 맞았던 것
  const tally = {
    name: { label: "제품 이름", ok: 0, total: 0 },
    group: { label: "같은 제품 묶기", ok: 0, total: 0 },
    time: { label: "장면 시각(3분 넘는 영상, 앞뒤 10초)", ok: 0, total: 0 },
  };
  const dropped = { ok: 0, total: 0 };
  const blanks = [];
  const unknown = [];

  for (const row of body) {
    const id = row[index.id];
    const verified = row[index.verified]?.trim();
    const isLong = Number(row[index.duration]) > LONG_VIDEO_SECONDS;

    const check = (key, column, applicable) => {
      const mark = readMark(row[index[column]]);
      if (!applicable) return;
      if (mark === null) return blanks.push(`${id}번 ${COLUMNS[column]}`);
      if (mark === undefined || mark === "na") return unknown.push(`${id}번 ${COLUMNS[column]}: '${row[index[column]]}'`);
      const target = key === "dropped" ? dropped : tally[key];
      target.total++;
      if (mark) target.ok++;
    };

    if (verified === VERIFIED_PASS) {
      // 공개될 언급: 세 가지를 잰다
      check("name", "nameOk", true);
      check("group", "groupOk", true);
      check("time", "timeOk", isLong);
    } else if (verified === VERIFIED_DROP) {
      // 두 번째 확인에서 빠진 언급: 실제로는 맞았는지(이름)만 센다
      check("dropped", "nameOk", true);
    } else {
      unknown.push(`${id}번 ${COLUMNS.verified}: '${verified ?? ""}'`);
    }
  }

  const rate = (t) => (t.total === 0 ? null : t.ok / t.total);
  const results = Object.values(tally).map((t) => ({
    ...t,
    rate: rate(t),
    // 잴 것이 하나도 없으면 막을 이유가 없으므로 통과로 본다
    pass: t.total === 0 || t.ok / t.total >= PASS_RATE,
  }));
  const complete = blanks.length === 0 && unknown.length === 0;
  return {
    rows: body.length,
    results,
    dropped: { ...dropped, rate: rate(dropped) },
    blanks,
    unknown,
    complete,
    pass: complete && results.every((r) => r.pass),
  };
}

const percent = (r) => (r === null ? "잴 것 없음" : `${(r * 100).toFixed(1)}%`);

export function printScore(categoryName, score) {
  console.log(`[${categoryName}] 측정 표 ${score.rows}줄`);
  for (const r of score.results) {
    console.log(`- ${r.label}: ${percent(r.rate)} (${r.ok}/${r.total}) ${r.pass ? "→ 95% 이상" : "→ 95% 미만"}`);
  }
  console.log(
    `- 참고) 두 번째 확인에서 빠진 언급 중 실제로는 맞았던 비율: ${percent(score.dropped.rate)} (${score.dropped.ok}/${score.dropped.total})`,
  );
  if (score.blanks.length > 0) {
    console.log(`\n아직 안 채운 칸 ${score.blanks.length}개: ${score.blanks.join(", ")}`);
  }
  if (score.unknown.length > 0) {
    console.log(`\n알 수 없는 표시 ${score.unknown.length}개 (O 또는 X로 적어 주세요): ${score.unknown.join(", ")}`);
  }
  console.log(`\n결과: ${score.pass ? "통과" : "미통과"}`);
  if (!score.complete) console.log("빈칸이나 알 수 없는 표시가 있어서 통과로 볼 수 없어요.");
}
