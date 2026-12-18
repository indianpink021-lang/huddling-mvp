// 화면 전체에서 같이 쓰는 모양 (docs/07_design.md 7·8장)
import Link from "next/link";
// 여백 넉넉하게 · 1px 부드러운 검정 테두리(line) · 둥글게 · 제목 24/20/16 · 주색은 핵심 버튼 + 선택된 것

export const ui = {
  // 화면 바깥: 가장자리 24px
  page: "mx-auto w-full max-w-xl px-6 pb-16 pt-6",
  title: "text-[24px] font-extrabold tracking-tight",
  desc: "mt-1 text-[14px] text-zinc-600",
  note: "text-[13px] text-zinc-500",
  // 카드: 흰 바탕, 모서리 20px, 안쪽 24px, 1px line 테두리. 1위도 같은 흰 카드다
  card: "rounded-[20px] border border-line bg-paper p-6",
  // 누를 수 있는 카드: 마우스를 올리거나(휴대폰은 누르는 동안) 바탕과 테두리가 주색으로 바뀐다. 글자는 ink 그대로
  cardHover: "transition hover:border-coral hover:bg-coral active:border-coral active:bg-coral",
  // 버튼: 높이 56px, 모서리 16px
  primaryButton:
    "flex h-14 w-full items-center justify-center rounded-2xl border border-brand bg-brand px-4 text-[16px] font-bold text-on-brand hover:brightness-95 disabled:opacity-60",
  selectedButton:
    "flex h-14 w-full items-center justify-center rounded-2xl border border-coral bg-coral px-4 text-[16px] font-bold text-ink disabled:opacity-60",
  secondaryButton:
    "flex h-14 w-full items-center justify-center rounded-2xl border border-line bg-paper px-4 text-[16px] font-bold text-ink hover:bg-zinc-50 disabled:opacity-60",
  disabledButton:
    "flex h-14 w-full items-center justify-center rounded-2xl border border-zinc-200 bg-zinc-100 px-4 text-[16px] font-bold text-zinc-400",
  // 배지: 누를 수 없는 정보 표시. 테두리 없이 옅은 회색 바탕 + 옅은 글자
  badge: "rounded-full bg-zinc-100 px-3 py-1 text-sm font-semibold text-zinc-600",
};

// 빈 화면·찾을 수 없음·오류 화면: 카드 안에 제목(16px) + 안내(14px) + 보조 버튼 하나 (docs/07_design.md 9장)
// 버튼은 링크(action) 또는 직접 넣은 것(children, 예: 오류 화면의 "다시 불러오기")을 쓴다.
export function EmptyState({
  title,
  desc,
  action,
  children,
}: {
  title: string;
  desc?: string;
  action?: { href: string; label: string };
  children?: React.ReactNode;
}) {
  return (
    <div className={`${ui.card} text-center`}>
      <p className="text-[16px] font-semibold">{title}</p>
      {desc && <p className={`${ui.desc} mt-2`}>{desc}</p>}
      {action && (
        <Link href={action.href} className={`${ui.secondaryButton} mt-6`}>
          {action.label}
        </Link>
      )}
      {children}
    </div>
  );
}

// 불러오지 못했을 때: 오류 내용(영어)은 서버 기록에만 남기고 화면에는 쉬운 말만 보여 준다.
// what은 조사까지 넣는다 (예: "제품을", "리스트를")
export function LoadFailed({ what, error }: { what: string; error: { message: string } }) {
  console.error(`${what} 불러오지 못했어요:`, error.message);
  return (
    <EmptyState
      title={`${what} 불러오지 못했어요`}
      desc="잠시 뒤 다시 열어 주세요."
      action={{ href: "/start", label: "첫 화면으로 가기" }}
    />
  );
}

// 언급 수: 숫자와 단위를 같은 크기(14px)로 붙여 쓴다. 숫자만 굵게.
export function Count({ n, unit = "개 영상에서 언급" }: { n: number; unit?: string }) {
  return (
    <span className="text-[14px] font-semibold">
      <span className="font-extrabold">{n}</span>
      {unit}
    </span>
  );
}

// 뒤로 가기 아이콘 버튼의 모양: 44px 누르는 칸, 글자 대신 왼쪽 꺾쇠. 직전 화면으로 가는 버튼(back-button.tsx)도 같이 쓴다.
export const backButtonClass =
  "-ml-2.5 inline-flex size-11 items-center justify-center rounded-full text-ink transition hover:bg-zinc-100 active:bg-zinc-200";

export function BackIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M15 18l-6-6 6-6" />
    </svg>
  );
}

// 정해진 곳으로 가는 뒤로 가기 (찾을 수 없는 화면처럼 '직전 화면'이 의미 없는 곳에 쓴다). 화면 읽기 프로그램에는 label을 읽어 준다.
export function BackButton({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} aria-label={label} title={label} className={`${backButtonClass} mb-4`}>
      <BackIcon />
    </Link>
  );
}

// 첫 화면(종류 고르기)으로 가는 링크: 집 아이콘 + "첫 화면". 내 리스트 링크와 같은 모양 (2026-12-18 처음 본 사람 테스트)
export function HomeLink({ className = "" }: { className?: string }) {
  return (
    <Link
      href="/start"
      className={`inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full px-3 text-[14px] font-semibold text-ink transition hover:bg-zinc-100 active:bg-zinc-200 ${className}`}
    >
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M3 10.5 12 3l9 7.5" />
        <path d="M5 9v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V9" />
      </svg>
      첫 화면
    </Link>
  );
}

// 순위 배지: 테두리 없는 알약, 옅은 회색 바탕. 1~3위는 메달 아이콘 + 글자, 4위부터는 글자만.
export function RankBadge({ rank }: { rank: number }) {
  return (
    <span
      // 아이콘 자체에 여백이 있어서, 아이콘이 있으면 왼쪽 안쪽 여백을 4px 줄인다(12px → 8px)
      className={`inline-flex items-center gap-1 rounded-full py-1 pr-3 text-sm font-bold ${
        rank <= 3 ? "pl-2" : "pl-3"
      } bg-zinc-100 text-zinc-700`}
    >
      {rank <= 3 && (
        // 메달 아이콘 (2026-12-16 function-icons의 '메달'로 바꿈): 가는 외곽선 + 오른쪽 끈만 코랄, 가운데 별은 글자색
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M7.97 11.12 4.85 4.72c-.33-.68.05-1.37.78-1.37h3.92L12 8.06" />
          <path d="M14.45 3.35h3.92c.73 0 1.11.69.78 1.37l-3.12 6.4a5.7 5.7 0 0 0-4.78-1.62Z" className="fill-coral" />
          <circle cx="12" cy="15.15" r="5.7" />
          <path d="M12 12.5c.4 1.5 1.15 2.25 2.65 2.65-1.5.4-2.25 1.15-2.65 2.65-.4-1.5-1.15-2.25-2.65-2.65 1.5-.4 2.25-1.15 2.65-2.65Z" fill="currentColor" stroke="none" />
        </svg>
      )}
      {rank}위
    </span>
  );
}

// 내 리스트로 가는 링크: 북마크 아이콘 + "내 리스트". 44px 높이, 테두리 없이 누르면 옅은 회색.
export function MyListLink({ className = "" }: { className?: string }) {
  return (
    <Link
      href="/list"
      className={`inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full px-3 text-[14px] font-semibold text-ink transition hover:bg-zinc-100 active:bg-zinc-200 ${className}`}
    >
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z" />
      </svg>
      내 리스트
    </Link>
  );
}
