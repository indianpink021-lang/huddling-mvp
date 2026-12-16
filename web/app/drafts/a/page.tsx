// 메인 화면 시안 A: 한 줄 목록형 (2026-12-15). DB를 읽지 않는 그림용 화면이다. 지금 첫 화면(/)은 그대로 둔다.
// 주소: /drafts/a
// 생각: 반려생활처럼 화면 폭을 다 쓰는 가로 카드를 세로로 쌓는다(docs/07_design.md 3·6장).
//       열린 종류를 맨 위에, 준비 중인 종류를 그 아래에 둔다. 종류가 늘어나도 같은 모양으로 아래로 이어진다.
// 토큰만 쓴다: 색 coral·paper·ink·line·on-brand + 시스템 회색(#F4F4F5·#E4E4E7·#71717A), 여백 24·16·40, 모서리 20·16·완전히 둥글게,
//              글자 24·20·16·14·13 (docs/07_design.md 7장)
import type { Metadata } from "next";
import Link from "next/link";
import { CategoryIcon } from "../../category-icon";
import { MyListLink, ui } from "../../ui";

export const metadata: Metadata = { title: "메인 시안 A", robots: { index: false } };

// 예시 데이터: 지금 DB의 종류 4개와 같다(열린 것은 수분크림 하나)
const CATEGORIES = [
  { slug: "moisture-cream", name: "수분크림", open: true },
  { slug: "sunscreen", name: "선크림", open: false },
  { slug: "cleansing-foam", name: "클렌징폼", open: false },
  { slug: "trouble-spot-care", name: "트러블 스팟 케어", open: false },
];

function Chevron() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0">
      <path d="m9 18 6-6-6-6" />
    </svg>
  );
}

export default function DraftA() {
  const open = CATEGORIES.filter((c) => c.open);
  const closed = CATEGORIES.filter((c) => !c.open);

  return (
    <main className={ui.page}>
      <div className="mt-2 flex items-center justify-between gap-3">
        <h1 className={ui.title}>다이소 입소문템</h1>
        <MyListLink />
      </div>
      <p className="mb-10 mt-3 text-[14px] text-[#71717A]">
        유튜브 영상 여러 개가 공통으로 말한 다이소 제품을 모았어요.
      </p>

      {/* 열린 종류: 누르면 목록으로 간다 */}
      <h2 className="mb-4 text-[20px] font-bold">찾는 종류를 골라 주세요</h2>
      <ul className="space-y-4">
        {open.map((c) => (
          <li key={c.slug}>
            <Link href={`/c/${c.slug}`} className={`group ${ui.card} ${ui.cardHover} flex items-center gap-4 text-ink`}>
              <span className="flex size-16 shrink-0 items-center justify-center rounded-full bg-[#F4F4F5] transition group-hover:bg-paper group-active:bg-paper">
                <CategoryIcon slug={c.slug} accent="fill-coral" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[20px] font-extrabold leading-snug">{c.name}</span>
                <span className="mt-1 block text-[14px] font-semibold">영상이 많이 고른 순서로 보기</span>
              </span>
              <Chevron />
            </Link>
          </li>
        ))}
      </ul>

      {/* 준비 중인 종류: 누를 수 없다. 시스템 회색으로 비활성을 보여 준다 */}
      <h2 className="mb-4 mt-10 text-[20px] font-bold">곧 열려요</h2>
      <ul className="space-y-4">
        {closed.map((c) => (
          <li
            key={c.slug}
            className="flex items-center gap-4 rounded-[20px] border border-[#E4E4E7] bg-[#F4F4F5] p-6 text-[#71717A]"
          >
            <span className="flex size-16 shrink-0 items-center justify-center rounded-full bg-paper">
              <CategoryIcon slug={c.slug} accent="fill-[#E4E4E7]" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[20px] font-bold leading-snug">{c.name}</span>
              <span className="mt-1 block text-[14px]">준비 중</span>
            </span>
          </li>
        ))}
      </ul>

      <p className="mt-10 rounded-2xl bg-[#F4F4F5] p-4 text-[13px] leading-relaxed text-[#71717A]">
        시안 A · 한 줄 목록형. 지금 첫 화면은 바뀌지 않았어요.
      </p>
    </main>
  );
}
