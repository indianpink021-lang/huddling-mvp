// 메인 화면 시안 B: 하나에 집중형 (2026-12-15). DB를 읽지 않는 그림용 화면이다. 지금 첫 화면(/)은 그대로 둔다.
// 주소: /drafts/b
// 생각: 지금 누를 수 있는 종류는 하나뿐이다. 그 하나를 큰 카드와 핵심 버튼으로 맨 위에 두고,
//       준비 중인 종류는 회색 카드 하나에 줄로 모아 작게 보여 준다(도메인 스토리 핵심 흐름 1번 "종류를 고르기만 한다").
//       화면에 큰 덩어리가 둘뿐이라 "한 번에 하나에 집중"(docs/07_design.md 6장)에 가깝다.
// 토큰만 쓴다: 색 coral·paper·ink·line·brand·on-brand + 시스템 회색(#F4F4F5·#E4E4E7·#71717A), 여백 24·16·40,
//              모서리 20·16·완전히 둥글게, 글자 24·20·16·14·13, 핵심 버튼 56px (docs/07_design.md 7·8장)
import type { Metadata } from "next";
import Link from "next/link";
import { CategoryIcon } from "../../category-icon";
import { MyListLink, ui } from "../../ui";

export const metadata: Metadata = { title: "메인 시안 B", robots: { index: false } };

// 예시 데이터: 지금 DB의 종류 4개와 같다(열린 것은 수분크림 하나)
const CATEGORIES = [
  { slug: "moisture-cream", name: "수분크림", open: true },
  { slug: "sunscreen", name: "선크림", open: false },
  { slug: "cleansing-foam", name: "클렌징폼", open: false },
  { slug: "trouble-spot-care", name: "트러블 스팟 케어", open: false },
];

export default function DraftB() {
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

      {/* 열린 종류: 종류마다 큰 카드 하나. 아이콘·이름·한 줄 설명을 가운데에 두고, 아래에 핵심 버튼 */}
      <section aria-labelledby="open-title" className="space-y-4">
        <h2 id="open-title" className="sr-only">
          지금 볼 수 있는 종류
        </h2>
        {open.map((c) => (
          <div key={c.slug} className={`${ui.card} text-center`}>
            <span className="mx-auto flex size-16 items-center justify-center rounded-full bg-[#F4F4F5] text-ink">
              <CategoryIcon slug={c.slug} accent="fill-coral" />
            </span>
            <p className="mt-4 text-[24px] font-extrabold">{c.name}</p>
            <p className="mt-2 text-[16px]">여러 영상이 함께 고른 {c.name}을 순서대로 보여 줘요.</p>
            <Link href={`/c/${c.slug}`} className={`${ui.primaryButton} mt-6`}>
              {c.name} 순위 보기
            </Link>
          </div>
        ))}
      </section>

      {/* 준비 중인 종류: 회색 카드 하나 안에 줄로 모은다. 누를 수 없다 */}
      <section aria-labelledby="soon-title" className="mt-10">
        <h2 id="soon-title" className="mb-4 text-[20px] font-bold">
          곧 열려요
        </h2>
        <ul className="rounded-[20px] border border-[#E4E4E7] bg-[#F4F4F5] px-6 text-[#71717A]">
          {closed.map((c, i) => (
            <li
              key={c.slug}
              className={`flex items-center gap-4 py-4 ${i > 0 ? "border-t border-[#E4E4E7]" : ""}`}
            >
              <CategoryIcon slug={c.slug} accent="fill-[#E4E4E7]" />
              <span className="flex-1 text-[16px] font-semibold">{c.name}</span>
              <span className="rounded-full bg-paper px-3 py-1 text-[13px] font-semibold">준비 중</span>
            </li>
          ))}
        </ul>
      </section>

      <p className="mt-10 rounded-2xl bg-[#F4F4F5] p-4 text-[13px] leading-relaxed text-[#71717A]">
        시안 B · 하나에 집중형. 지금 첫 화면은 바뀌지 않았어요.
      </p>
    </main>
  );
}
