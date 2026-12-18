// S7. 첫 화면: 찾는 제품 종류를 골라 들어간다 (docs/06_slices.md, 05_decisions.md 4·8번)
// 주소: /start (2026-12-18에 / 에서 옮김. / 는 처음 온 사람용 랜딩)
// 모양: 시안 A "한 줄 목록형"(2026-12-15 고름, /drafts/a). 반려생활처럼 화면 폭을 다 쓰는 가로 카드를 세로로 쌓는다.
//       열린 종류를 "찾는 종류를 골라 주세요" 아래에, 준비 중인 종류를 "곧 열려요" 아래에 둔다. 제품 사진은 쓰지 않는다(8번).
// 상태: ① 열린 종류 — 누르면 /c/[slug]로 간다 ② 닫힌 종류 — "준비 중", 누를 수 없다(시스템 회색)
import Link from "next/link";
import { Suspense } from "react";
import { getCategories } from "@/lib/public-data";
import { CategoryIcon } from "../category-icon";
import { Logo } from "../logo";
import { EmptyState, MyListLink, ui } from "../ui";

function Chevron() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0">
      <path d="m9 18 6-6-6-6" />
    </svg>
  );
}

// 종류 목록은 모두에게 같아서 서버에 담아 둔 것을 쓴다(lib/public-data.ts, 최대 10분 늦게 반영).
// 그래서 이 화면은 통째로 미리 만들어져, 홈 버튼을 누르면 바로 보인다.
async function CategoryList() {
  // 공개 키로 읽는다: 종류는 누구나 읽을 수 있다(S1의 규칙). 닫힌 종류도 "준비 중"으로 보여야 한다.
  let data;
  try {
    data = await getCategories();
  } catch (error) {
    console.error("종류를 불러오지 못했어요:", (error as Error).message);
    return <EmptyState title="종류를 불러오지 못했어요" desc="잠시 뒤 다시 열어 주세요." />;
  }

  const open = data.filter((c) => c.is_open);
  const closed = data.filter((c) => !c.is_open);

  return (
    <>
      {open.length > 0 && (
        <section aria-labelledby="open-title">
          <h2 id="open-title" className="mb-4 text-[20px] font-bold">
            찾는 종류를 골라 주세요
          </h2>
          <ul className="space-y-4">
            {open.map((category) => (
              <li key={category.id}>
                {/* prefetch: 누르기 전에 제품 목록 내용까지 미리 받아 둔다(바로 보이게) */}
                <Link
                  href={`/c/${category.slug}`}
                  prefetch={true}
                  className={`group ${ui.card} ${ui.cardHover} flex items-center gap-4 text-ink`}
                >
                  {/* 아이콘 칸: 옅은 회색 동그라미 + 코랄 포인트. 카드가 주색으로 바뀌면 동그라미는 흰색으로 바꿔 포인트가 묻히지 않게 한다 */}
                  <span className="flex size-16 shrink-0 items-center justify-center rounded-full bg-[#F4F4F5] transition group-hover:bg-paper group-active:bg-paper">
                    <CategoryIcon slug={category.slug} accent="fill-coral" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[20px] font-extrabold leading-snug">{category.name}</span>
                    <span className="mt-1 block text-[14px] font-semibold">영상이 많이 고른 순서로 보기</span>
                  </span>
                  <Chevron />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {closed.length > 0 && (
        <section aria-labelledby="soon-title" className={open.length > 0 ? "mt-10" : ""}>
          <h2 id="soon-title" className="mb-4 text-[20px] font-bold">
            곧 열려요
          </h2>
          <ul className="space-y-4">
            {closed.map((category) => (
              <li
                key={category.id}
                className="flex items-center gap-4 rounded-[20px] border border-[#E4E4E7] bg-[#F4F4F5] p-6 text-[#71717A]"
              >
                <span className="flex size-16 shrink-0 items-center justify-center rounded-full bg-paper">
                  <CategoryIcon slug={category.slug} accent="fill-[#E4E4E7]" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[20px] font-bold leading-snug">{category.name}</span>
                  <span className="mt-1 block text-[14px]">준비 중</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

export default function Home() {
  return (
    <main className={ui.page}>
      <div className="mt-2 flex items-center justify-between gap-3">
        {/* 서비스 로고(득템있소). 글자는 그림이라 h1 안에 숨은 이름 글자를 함께 둔다 */}
        <h1>
          <Logo />
        </h1>
        {/* 버튼 칸 자체를 화면 가장자리 여백(24px) 안에 둔다 */}
        <MyListLink />
      </div>
      {/* 로고와 설명 사이 16px(로고는 40px, 머리 줄은 44px라 위아래 2px씩 남는다: 2 + 14) */}
      <p className="mb-10 mt-3.5 text-[14px] text-[#71717A]">
        유튜브 영상 여러 개가 공통으로 말한 다이소 제품을 모았어요.
      </p>
      <Suspense fallback={<p className="text-zinc-500">불러오는 중…</p>}>
        <CategoryList />
      </Suspense>
      {/* 맨 아래 작은 링크: 모으는 정보 안내 (/privacy) */}
      <footer className="mt-16 pb-4 text-center">
        <Link href="/privacy" className="text-[13px] text-zinc-500 underline underline-offset-2 hover:text-ink">
          모으는 정보 안내
        </Link>
      </footer>
    </main>
  );
}
