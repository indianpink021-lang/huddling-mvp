// Tavily 검색 품질 검증용 로컬 서버 (외부 의존성 없음, Node 18+)
// API 키는 서버에서만 사용하고 브라우저로는 절대 보내지 않는다.
const http = require("http");
const fs = require("fs");
const path = require("path");

// ---- .env 로드 (dotenv 없이 간단 파싱) ----
function loadEnv() {
  const envPath = path.join(__dirname, ".env");
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (!m || line.trim().startsWith("#")) continue;
    let value = m[2];
    if (/^(['"]).*\1$/.test(value)) value = value.slice(1, -1);
    if (!(m[1] in process.env)) process.env[m[1]] = value;
  }
}
loadEnv();

const PORT = Number(process.env.PORT) || 3000;
const API_KEY = process.env.TAVILY_API_KEY;
const TAVILY = "https://api.tavily.com";

function sendJson(res, status, data) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(data));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (c) => {
      body += c;
      if (body.length > 1e6) reject(new Error("요청 본문이 너무 큽니다."));
    });
    req.on("end", () => resolve(body));
    req.on("error", reject);
  });
}

// Tavily 호출 결과를 { ok, status, data } 형태로 통일
async function callTavily(method, endpoint, body) {
  const resp = await fetch(TAVILY + endpoint, {
    method,
    headers: {
      Authorization: `Bearer ${API_KEY}`,
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(60000),
  });
  const text = await resp.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    data = { raw: text };
  }
  return { ok: resp.ok, status: resp.status, data };
}

function tavilyErrorMessage(status, data) {
  const detail =
    (data && (data.detail?.error || data.detail || data.error || data.message)) || "";
  const hints = {
    400: "요청 형식 오류",
    401: "API 키가 잘못되었거나 없습니다",
    403: "접근 권한이 없습니다",
    429: "요청 한도 초과(Rate limit)",
    432: "플랜 크레딧 한도 초과",
    433: "Pay-as-you-go 한도 초과",
    500: "Tavily 서버 오류",
  };
  const base = hints[status] || "Tavily API 오류";
  return `${base} (HTTP ${status})${detail ? `: ${typeof detail === "string" ? detail : JSON.stringify(detail)}` : ""}`;
}

async function handleSearch(req, res) {
  if (!API_KEY) {
    return sendJson(res, 500, {
      error: ".env 파일에 TAVILY_API_KEY가 설정되지 않았습니다. .env.example을 참고하세요.",
    });
  }
  let input;
  try {
    input = JSON.parse((await readBody(req)) || "{}");
  } catch {
    return sendJson(res, 400, { error: "잘못된 요청 JSON입니다." });
  }

  const query = String(input.query || "").trim();
  if (!query) return sendJson(res, 400, { error: "검색어를 입력하세요." });

  const depth = input.search_depth === "advanced" ? "advanced" : "basic";
  const maxResults = Math.min(Math.max(parseInt(input.max_results, 10) || 5, 1), 20);
  const payload = {
    query,
    search_depth: depth,
    max_results: maxResults,
    include_answer: !!input.include_answer,
    include_usage: true,
  };
  if (input.korea_only) {
    payload.topic = "general";
    payload.country = "south korea";
  }
  const domains = String(input.include_domains || "")
    .split(/[\s,]+/)
    .map((d) => d.trim())
    .filter(Boolean);
  if (domains.length) payload.include_domains = domains;

  const started = Date.now();
  try {
    const r = await callTavily("POST", "/search", payload);
    const elapsedMs = Date.now() - started;
    if (!r.ok) {
      return sendJson(res, r.status, {
        error: tavilyErrorMessage(r.status, r.data),
        request: payload,
        raw: r.data,
      });
    }
    return sendJson(res, 200, { request: payload, elapsedMs, raw: r.data });
  } catch (e) {
    const msg = e.name === "TimeoutError" ? "Tavily 응답 시간 초과(60초)" : `네트워크 오류: ${e.message}`;
    return sendJson(res, 502, { error: msg, request: payload });
  }
}

// 계정/키 단위 크레딧 사용량 (이 호출 자체는 크레딧을 쓰지 않음)
async function handleUsage(req, res) {
  if (!API_KEY) return sendJson(res, 500, { error: "TAVILY_API_KEY가 설정되지 않았습니다." });
  try {
    const r = await callTavily("GET", "/usage");
    if (!r.ok) return sendJson(res, r.status, { error: tavilyErrorMessage(r.status, r.data), raw: r.data });
    return sendJson(res, 200, { raw: r.data });
  } catch (e) {
    return sendJson(res, 502, { error: `네트워크 오류: ${e.message}` });
  }
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  if (req.method === "POST" && url.pathname === "/api/search") return handleSearch(req, res);
  if (req.method === "GET" && url.pathname === "/api/usage") return handleUsage(req, res);
  if (req.method === "GET" && url.pathname === "/api/status") {
    return sendJson(res, 200, { hasKey: !!API_KEY });
  }
  if (req.method === "GET" && (url.pathname === "/" || url.pathname === "/index.html")) {
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    return fs.createReadStream(path.join(__dirname, "public", "index.html")).pipe(res);
  }
  sendJson(res, 404, { error: "Not found" });
});

// 로컬에서만 접근 가능하도록 127.0.0.1에 바인딩
server.listen(PORT, "127.0.0.1", () => {
  console.log(`Tavily 검색 테스트: http://localhost:${PORT}`);
  if (!API_KEY) console.warn("⚠️  .env에 TAVILY_API_KEY가 없습니다.");
});
