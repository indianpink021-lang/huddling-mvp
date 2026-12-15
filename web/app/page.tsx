// S7. 첫 화면: 찾는 제품 종류를 그리드에서 고른다 (docs/06_slices.md, 05_decisions.md 4·8번)
// 주소: /
// 종류 4개를 세로형 칸에 아이콘과 함께 보여 준다. 제품 사진은 쓰지 않는다(05_decisions.md 8번).
// 모양: 잼페이스처럼 아이콘을 가운데, 이름을 그 아래에 둔다(docs/07_design.md 9장).
// 상태: ① 열린 종류 — 누르면 /c/[slug]로 간다 ② 닫힌 종류 — "준비 중", 누를 수 없다
import Link from "next/link";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { CategoryIcon } from "./category-icon";
import { ui } from "./ui";

// 요청할 때마다 DB에서 새로 읽는다. cacheComponents 설정 때문에 <Suspense> 안에서 읽어야 한다.
async function CategoryGrid() {
  const supabase = await createClient();

  // 공개 키로 읽는다: 종류는 누구나 읽을 수 있다(S1의 규칙). 닫힌 종류도 "준비 중"으로 보여야 한다.
  const { data, error } = await supabase
    .from("categories")
    .select("id, slug, name, is_open")
    .order("sort_order");

  if (error) {
    return <p className="text-red-600">종류를 불러오지 못했어요: {error.message}</p>;
  }

  return (
    <ul className="grid grid-cols-2 gap-4">
      {(data ?? []).map((category) => (
        <li key={category.id}>
          {category.is_open ? (
            <Link
              href={`/c/${category.slug}`}
              className="flex h-44 flex-col items-center justify-center gap-3 rounded-[20px] border-[1.5px] border-ink bg-paper p-6 text-center transition hover:bg-zinc-50"
            >
              <span className="flex size-16 shrink-0 items-center justify-center rounded-full border-[1.5px] border-ink bg-coral text-ink">
                <CategoryIcon slug={category.slug} />
              </span>
              <span className="text-[20px] font-bold">{category.name}</span>
            </Link>
          ) : (
            <div
              aria-disabled="true"
              className="flex h-44 flex-col items-center justify-center gap-3 rounded-[20px] border-[1.5px] border-zinc-200 bg-zinc-50 p-6 text-center text-zinc-400"
            >
              <span className="flex size-16 shrink-0 items-center justify-center rounded-full bg-zinc-100">
                <CategoryIcon slug={category.slug} />
              </span>
              <span>
                <span className="block text-[20px] font-bold">{category.name}</span>
                <span className="text-sm">준비 중</span>
              </span>
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}

export default function Home() {
  return (
    <main className={ui.page}>
      <h1 className={`${ui.title} mt-2`}>다이소 입소문템</h1>
      <p className={`${ui.desc} mb-8`}>
        유튜브 영상 여러 개가 공통으로 말한 다이소 제품을 모았어요.
        <br />
        찾는 제품 종류를 골라 주세요.
      </p>
      <Suspense fallback={<p className="text-zinc-500">불러오는 중…</p>}>
        <CategoryGrid />
      </Suspense>
    </main>
  );
}
