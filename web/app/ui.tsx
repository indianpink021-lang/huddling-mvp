// 화면 전체에서 같이 쓰는 모양 (docs/07_design.md 7·8장)
// 여백 넉넉하게 · 1.5px 검정 테두리 · 둥글게 · 제목 24/20/16 · 숫자만 크게 · 주색은 핵심 버튼 + 선택된 것

export const ui = {
  // 화면 바깥: 가장자리 24px
  page: "mx-auto w-full max-w-xl px-6 pb-16 pt-6",
  backLink: "mb-6 inline-block text-sm font-medium text-zinc-600 hover:underline",
  title: "text-[24px] font-extrabold tracking-tight",
  desc: "mt-1 text-[14px] text-zinc-600",
  note: "text-[13px] text-zinc-500",
  // 카드: 모서리 20px, 안쪽 24px. 바탕은 쓰는 곳에서 정한다(선택된 것만 coral)
  card: "rounded-[20px] border-[1.5px] border-ink p-6",
  // 버튼: 높이 56px, 모서리 16px
  primaryButton:
    "flex h-14 w-full items-center justify-center rounded-2xl border-[1.5px] border-brand bg-brand px-4 text-[16px] font-bold text-on-brand hover:brightness-95 disabled:opacity-60",
  selectedButton:
    "flex h-14 w-full items-center justify-center rounded-2xl border-[1.5px] border-ink bg-coral px-4 text-[16px] font-bold text-ink disabled:opacity-60",
  secondaryButton:
    "flex h-14 w-full items-center justify-center rounded-2xl border-[1.5px] border-ink bg-paper px-4 text-[16px] font-bold text-ink hover:bg-zinc-50 disabled:opacity-60",
  disabledButton:
    "flex h-14 w-full items-center justify-center rounded-2xl border-[1.5px] border-zinc-200 bg-zinc-100 px-4 text-[16px] font-bold text-zinc-400",
  badge: "rounded-full border-[1.5px] border-ink bg-paper px-3 py-1 text-sm font-semibold",
};

// 숫자만 크게(28px), 단위는 작게(14px)
export function Count({ n, unit = "개 영상에서 언급" }: { n: number; unit?: string }) {
  return (
    <span className="flex items-baseline gap-1">
      <span className="text-[28px] font-extrabold leading-none">{n}</span>
      <span className="text-[14px] font-semibold">{unit}</span>
    </span>
  );
}
