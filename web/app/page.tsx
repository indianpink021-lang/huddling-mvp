// S1. 임시 첫 화면 (docs/06_slices.md)
// 주소: /
// 종류 4개의 이름과 "찾아 둔 영상 N개"만 글자로 보여 준다. S7에서 진짜 첫 화면으로 바꾼다.
// 상태: ① 영상이 있음("찾아 둔 영상 N개") ② 아직 없음("영상을 모으는 중이에요")
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";

// 요청할 때마다 DB에서 새로 읽는다. cacheComponents 설정 때문에 <Suspense> 안에서 읽어야 한다.
async function CategoryList() {
  const supabase = await createClient();

  // 공개 키로 읽는다: 종류(누구나 읽기)와 종류마다 영상 수(보기)
  const [categoriesResult, countsResult] = await Promise.all([
    supabase.from("categories").select("id, name").order("sort_order"),
    supabase.from("category_video_counts").select("category_id, video_count"),
  ]);

  const error = categoriesResult.error ?? countsResult.error;
  if (error) {
    return <p className="text-red-600">종류를 불러오지 못했어요: {error.message}</p>;
  }

  const counts = new Map(
    (countsResult.data ?? []).map((row) => [row.category_id, row.video_count]),
  );

  return (
    <ul className="divide-y divide-zinc-200 border-y border-zinc-200">
      {(categoriesResult.data ?? []).map((category) => {
        const count = counts.get(category.id) ?? 0;
        return (
          <li key={category.id} className="flex justify-between py-3">
            <span className="font-medium">{category.name}</span>
            <span className="text-sm text-zinc-500">
              {count > 0 ? `찾아 둔 영상 ${count}개` : "영상을 모으는 중이에요"}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-xl p-6">
      <h1 className="mb-4 text-xl font-bold">다이소 입소문템</h1>
      <Suspense fallback={<p className="text-zinc-500">불러오는 중…</p>}>
        <CategoryList />
      </Suspense>
    </main>
  );
}
