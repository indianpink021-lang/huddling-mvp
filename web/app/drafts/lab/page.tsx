// 디자인 시안 페이지 (docs/07_design.md 6~9장을 눈으로 보는 곳). DB를 읽지 않는 그림용 화면이다.
// 주소: /drafts/lab
// 정한 것 9가지: 여백 넉넉 · 테두리 선 · 둥글게 · 제목 중간 · 숫자만 크게 · 주색은 핵심+선택
//                · 보조 버튼 테두리 · 있음·없음은 채운 점/빈 점 · 결과는 아래 토스트
// 아래 "언급 현황 화면"의 제품·영상·언급은 모양을 보려고 만든 **예시 데이터**다.
import type { Metadata } from "next";

export const metadata: Metadata = { title: "디자인 시안", robots: { index: false } };

// ── 토큰 (docs/07_design.md 6장) ────────────────────────────
const card = "rounded-[20px] border p-6"; // 선·바탕은 따로 정한다 (카드는 모두 border-line bg-paper)
const button = "flex h-14 w-full items-center justify-center rounded-2xl border px-4 text-[16px] font-bold";
const primaryButton = `${button} border-brand bg-brand text-on-brand`;
const selectedButton = `${button} border-coral bg-coral text-ink`;
const secondaryButton = `${button} border-line bg-paper text-ink`;
const disabledButton = `${button} border-zinc-200 bg-zinc-100 text-zinc-400`;
const badge = "rounded-full border px-3 py-1 text-sm font-semibold";

// ── 컴포넌트 ────────────────────────────────────────────────
function Label({ children }: { children: React.ReactNode }) {
  return <h2 className="mb-3 text-[13px] font-semibold text-zinc-500">{children}</h2>;
}

function Count({ n, unit = "개 영상에서 언급" }: { n: number; unit?: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className="text-[28px] font-extrabold leading-none">{n}</span>
      <span className="text-[14px] font-semibold">{unit}</span>
    </span>
  );
}

function ProductCard({ rank, name, n }: { rank: number; name: string; n: number }) {
  return (
    <article className={`${card} border-line bg-paper`}>
      <span className="text-sm font-bold">{rank}위</span>
      <p className="mt-2 text-[20px] font-extrabold leading-snug">{name}</p>
      <div className="mt-5">
        <Count n={n} />
      </div>
    </article>
  );
}

// 있음 = 검정으로 채운 점, 없음 = 회색 선 점 (색이 아니라 모양으로 구분한다)
function Dot({ on }: { on: boolean }) {
  return (
    <span
      role="img"
      aria-label={on ? "언급 있음" : "언급 없음"}
      className={`inline-block size-4 rounded-full border-[1.5px] ${on ? "border-ink bg-ink" : "border-zinc-300 bg-paper"}`}
    />
  );
}

// 영상 번호 배지: 표 머리와 그 위 설명에 같은 모양으로 쓴다
function NumBadge({ n }: { n: number }) {
  return (
    <span className="inline-flex size-5 items-center justify-center rounded-full border border-line bg-paper text-[13px] font-bold leading-none text-ink">
      {n}
    </span>
  );
}

function Toast({ children }: { children: React.ReactNode }) {
  return (
    <div role="status" className="flex h-12 items-center rounded-2xl bg-ink px-5 text-[15px] font-semibold text-on-brand">
      {children}
    </div>
  );
}

// ── 언급 현황 화면의 예시 데이터 ─────────────────────────────
const VIDEOS = ["피부결", "치카", "멍도리", "거지코덕", "웰니스", "슬기"];
const ROWS: { name: string; on: boolean[] }[] = [
  { name: "후시덤 베리어 리페어 수분크림", on: [true, true, true, true, true, false] },
  { name: "바이 리얼베리어 세라베이스 카밍 모이스처라이징 크림", on: [true, false, true, true, true, true] },
  { name: "마데카21 테카 솔루션 수딩 크림", on: [false, true, false, true, false, true] },
  { name: "더랩 바이 블랑두 클리어 히알 물광 크림", on: [true, false, false, false, true, false] },
];

const grid = "grid grid-cols-[repeat(6,minmax(0,1fr))_48px]"; // 점 6칸 + 합계 칸

function MentionStatusScreen() {
  return (
    <div className="overflow-hidden rounded-[28px] border border-line bg-paper">
      <div className="px-6 pb-8 pt-6">
        <span className="text-sm font-medium text-zinc-600">← 수분크림</span>
        <h1 className="mt-5 text-[24px] font-extrabold tracking-tight">언급 현황</h1>
        <p className="mt-1 text-[14px] text-zinc-600">어떤 영상이 어떤 제품을 말했는지 한눈에 봐요.</p>

        <div className="mt-6 grid grid-cols-2 gap-4">
          <div className={`${card} border-line bg-paper`}>
            <p className="text-[13px] font-semibold text-zinc-600">분석한 영상</p>
            <div className="mt-2"><Count n={VIDEOS.length} unit="개" /></div>
          </div>
          <div className={`${card} border-line bg-paper`}>
            <p className="text-[13px] font-semibold text-zinc-600">2개 이상에서 나온 제품</p>
            <div className="mt-2"><Count n={ROWS.length} unit="개" /></div>
          </div>
        </div>

        {/* 번호 설명을 표보다 먼저 읽게 표 바로 위에 둔다 */}
        <ol aria-label="영상 번호" className="mt-6 flex flex-wrap gap-x-4 gap-y-2 text-[13px] text-zinc-600">
          {VIDEOS.map((v, i) => (
            <li key={v} className="flex items-center gap-1.5">
              <NumBadge n={i + 1} /> {v}
            </li>
          ))}
        </ol>

        {/* 휴대폰 폭에서 이름이 접히지 않게: 이름은 한 줄 전체, 그 아래에 점 6개 + 합계 */}
        <div className="mt-3 overflow-hidden rounded-[20px] border border-line" role="table" aria-label="영상별 언급 현황">
          <div role="row" className={`${grid} bg-zinc-50 px-5 py-3 text-[12px] font-semibold text-zinc-600`}>
            {VIDEOS.map((v, i) => (
              <span key={v} role="columnheader" aria-label={`${i + 1} ${v}`} className="flex justify-center">
                <NumBadge n={i + 1} />
              </span>
            ))}
            <span role="columnheader" className="self-center text-right">합계</span>
          </div>
          {ROWS.map((row) => (
            <div key={row.name} role="row" className="border-t border-line px-5 py-4">
              <p role="rowheader" className="text-[15px] font-bold leading-snug">{row.name}</p>
              <div className={`${grid} mt-3 items-center`}>
                {row.on.map((on, i) => (
                  <span key={i} role="cell" className="flex justify-center">
                    <Dot on={on} />
                  </span>
                ))}
                <span role="cell" className="text-right text-[28px] font-extrabold leading-none">
                  {row.on.filter(Boolean).length}
                </span>
              </div>
            </div>
          ))}
        </div>

        <p className="mt-4 flex items-center gap-4 text-[13px] text-zinc-600">
          <span className="flex items-center gap-1.5"><Dot on /> 언급 있음</span>
          <span className="flex items-center gap-1.5"><Dot on={false} /> 언급 없음</span>
        </p>

        <div className="mt-8 space-y-3">
          <button className={primaryButton}>1위 제품 보기</button>
          <button className={secondaryButton}>영상 목록 보기</button>
        </div>

        <div className="mt-6">
          <Toast>✓ 리스트에 저장했어요</Toast>
        </div>
      </div>
    </div>
  );
}

export default function Lab() {
  return (
    <main className="mx-auto w-full max-w-xl space-y-10 px-6 pb-16 pt-8">
      <header>
        <h1 className="text-[24px] font-extrabold tracking-tight">디자인 시안</h1>
        <p className="mt-1 text-[14px] text-zinc-600">docs/07_design.md에서 정한 9가지를 그대로 그렸어요.</p>
      </header>

      <section>
        <Label>화면 · 언급 현황 (예시 데이터)</Label>
        <MentionStatusScreen />
      </section>

      <section>
        <Label>버튼</Label>
        <div className="space-y-4">
          <button className={primaryButton}>리스트에 저장하기</button>
          <button aria-pressed="true" className={selectedButton}>리스트에 저장됨 ✓ (누른 상태)</button>
          <button className={secondaryButton}>다이소몰에서 성분 보기 ↗</button>
          <button disabled className={disabledButton}>준비 중</button>
        </div>
      </section>

      <section>
        <Label>카드</Label>
        <div className="space-y-4">
          <ProductCard rank={1} name="후시덤 베리어 리페어 수분크림" n={5} />
          <ProductCard rank={2} name="바이 리얼베리어 세라베이스 카밍 모이스처라이징 크림" n={5} />
          <article className={`${card} border-line bg-paper`}>
            <h3 className="mb-4 flex items-center gap-2 text-[20px] font-bold">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M7.6 11.75c1.45-.92 2.45-2.15 3.04-3.78l1.15-3.19c.27-.74 1.04-1.1 1.75-.79 1.15.51 1.77 1.74 1.53 3.04l-.48 2.55h4.03c1.5 0 2.61 1.38 2.3 2.84l-1.08 5.03c-.31 1.46-1.61 2.5-3.09 2.5h-5.04c-1.74 0-3.06-.41-4.11-1.1" />
                <rect x="3.1" y="10.4" width="4.5" height="9.5" rx="1.4" className="fill-coral" />
              </svg>
              영상에서 좋다고 한 점
            </h3>
            <p className="text-[16px] leading-relaxed">&lsquo;촉촉하게 발린다&rsquo;라고 말해요</p>
          </article>
        </div>
      </section>

      <section>
        <Label>표 한 줄</Label>
        <div className="overflow-hidden rounded-[20px] border border-line">
          <div className="flex items-center justify-between gap-4 bg-zinc-50 px-6 py-3 text-[13px] font-semibold text-zinc-600">
            <span>제품</span>
            <span>언급 영상</span>
          </div>
          <div className="flex items-center justify-between gap-4 border-t border-line px-6 py-4">
            <span className="text-[16px] font-semibold">마데카21 테카 솔루션 수딩 크림</span>
            <span className="shrink-0"><Count n={3} unit="개" /></span>
          </div>
        </div>
      </section>

      <section>
        <Label>배지 · 있음·없음 점</Label>
        <div className="flex flex-wrap items-center gap-3">
          <span className="rounded-full bg-zinc-100 px-3 py-1 text-sm font-bold text-zinc-700">1위</span>
          <span className="rounded-full bg-zinc-100 px-3 py-1 text-sm font-semibold text-zinc-600">영상 3개</span>
          <span className={`${badge} border-zinc-200 bg-zinc-100 text-zinc-500`}>준비 중</span>
          <Dot on />
          <Dot on={false} />
        </div>
      </section>

      <section>
        <Label>결과 알림 (아래 토스트, 2.5초 뒤 사라짐)</Label>
        <div className="space-y-3">
          <Toast>✓ 리스트에 저장했어요</Toast>
          <Toast>알려 주셔서 고마워요</Toast>
        </div>
      </section>
    </main>
  );
}
