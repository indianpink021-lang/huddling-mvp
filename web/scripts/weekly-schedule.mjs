// S14. 주간 수집(npm run weekly)을 매주 정해진 시각에 이 Mac에서 저절로 돌린다 (docs/06_slices.md)
//
// 실행: web 폴더에서
//   npm run weekly:schedule              매주 일요일 밤 10시에 돌도록 등록한다
//   npm run weekly:schedule -- status    등록됐는지와 마지막 실행 기록을 보여 준다
//   npm run weekly:schedule -- now       등록한 것을 지금 한 번 돌린다(확인용)
//   npm run weekly:unschedule            등록을 뺀다
//
// 어떻게 도나
// - Mac의 예약 실행 기능(launchd)에 ~/Library/LaunchAgents/com.huddling.weekly.plist 를 만들어 등록한다.
//   이 파일에는 이 컴퓨터의 폴더 경로가 들어가므로 저장소에 넣지 않고, 이 스크립트가 그때그때 만든다.
// - 비밀 키는 지금처럼 web/.env.local 에서만 읽는다(다른 곳에 넣지 않는다).
// - Mac이 잠자고 있었으면 깨어날 때 돈다. 꺼져 있었으면 그 주는 건너뛴다.
// - 실행할 때마다 결과를 web/out/weekly.log 에 이어 적는다.

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const LABEL = "com.huddling.weekly";
const WEEKDAY = 0; // 일요일 (launchd: 0 = 일요일)
const HOUR = 22; // 밤 10시 (이 Mac의 시간대 기준)
const MINUTE = 0;

const webDir = fileURLToPath(new URL("..", import.meta.url)).replace(/\/$/, "");
const plistPath = join(homedir(), "Library", "LaunchAgents", `${LABEL}.plist`);
const logPath = join(webDir, "out", "weekly.log");
const domain = `gui/${process.getuid()}`;

const xml = (s) => s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
const sh = (s) => `'${s.replaceAll("'", `'\\''`)}'`;

function launchctl(...args) {
  try {
    return { ok: true, out: execFileSync("launchctl", args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }) };
  } catch (e) {
    return { ok: false, out: `${e.stdout ?? ""}${e.stderr ?? ""}` };
  }
}

function install() {
  if (!existsSync(join(webDir, ".env.local"))) {
    console.error("web/.env.local 이 없어요. 비밀 키가 있는 이 파일이 있어야 주간 수집이 돌아요.");
    process.exit(1);
  }
  mkdirSync(join(webDir, "out"), { recursive: true });
  mkdirSync(join(homedir(), "Library", "LaunchAgents"), { recursive: true });

  // 실행할 때마다 시작 시각을 한 줄 적고, 주간 수집을 돌린다.
  const command = [
    `echo ""`,
    `echo "===== 예약 실행 $(date '+%Y-%m-%d %H:%M:%S') ====="`,
    `exec ${sh(process.execPath)} --env-file=.env.local scripts/weekly.mjs`,
  ].join("; ");

  const plist = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>${LABEL}</string>
  <key>ProgramArguments</key>
  <array>
    <string>/bin/sh</string>
    <string>-c</string>
    <string>${xml(command)}</string>
  </array>
  <key>WorkingDirectory</key><string>${xml(webDir)}</string>
  <key>StartCalendarInterval</key>
  <dict>
    <key>Weekday</key><integer>${WEEKDAY}</integer>
    <key>Hour</key><integer>${HOUR}</integer>
    <key>Minute</key><integer>${MINUTE}</integer>
  </dict>
  <key>StandardOutPath</key><string>${xml(logPath)}</string>
  <key>StandardErrorPath</key><string>${xml(logPath)}</string>
  <key>ProcessType</key><string>Background</string>
</dict>
</plist>
`;
  writeFileSync(plistPath, plist, "utf8");
  launchctl("bootout", `${domain}/${LABEL}`); // 이미 등록돼 있으면 뺐다가 다시 넣는다
  const r = launchctl("bootstrap", domain, plistPath);
  if (!r.ok) {
    console.error("예약 실행에 등록하지 못했어요:", r.out.trim());
    process.exit(1);
  }
  console.log("매주 일요일 밤 10시에 주간 수집이 돌도록 등록했어요.");
  console.log(`실행 기록: web/out/weekly.log`);
}

function uninstall() {
  launchctl("bootout", `${domain}/${LABEL}`);
  if (existsSync(plistPath)) unlinkSync(plistPath);
  console.log("주간 수집 예약을 뺐어요.");
}

function status() {
  const r = launchctl("print", `${domain}/${LABEL}`);
  if (!r.ok) {
    console.log("예약돼 있지 않아요. npm run weekly:schedule 로 등록해 주세요.");
  } else {
    const state = /\bstate = (\S+)/.exec(r.out)?.[1] ?? "?";
    const lastExit = /last exit code = (.+)/.exec(r.out)?.[1] ?? "아직 안 돎";
    const runs = /\bruns = (\d+)/.exec(r.out)?.[1] ?? "0";
    console.log(`예약돼 있어요: 매주 일요일 ${HOUR}:${String(MINUTE).padStart(2, "0")}`);
    console.log(`지금 상태: ${state === "running" ? "도는 중" : "기다리는 중"} · 등록 뒤 돈 횟수: ${runs} · 마지막 종료 코드: ${lastExit}`);
  }
  if (existsSync(logPath)) {
    const lines = readFileSync(logPath, "utf8").trimEnd().split("\n");
    const start = lines.findLastIndex((l) => l.startsWith("===== 예약 실행"));
    console.log("\n마지막 실행 기록 (web/out/weekly.log):");
    console.log(lines.slice(Math.max(start, lines.length - 40)).join("\n"));
  }
}

function runNow() {
  const r = launchctl("kickstart", `${domain}/${LABEL}`);
  if (!r.ok) {
    console.error("지금 돌리지 못했어요. 먼저 npm run weekly:schedule 로 등록해 주세요.", r.out.trim());
    process.exit(1);
  }
  console.log("예약한 주간 수집을 지금 한 번 돌렸어요. 끝나면 npm run weekly:schedule -- status 로 결과를 보세요.");
}

const action = process.argv[2] ?? "install";
if (action === "install") install();
else if (action === "uninstall") uninstall();
else if (action === "status") status();
else if (action === "now") runNow();
else {
  console.error("install, status, now, uninstall 중 하나를 적어 주세요.");
  process.exit(1);
}
