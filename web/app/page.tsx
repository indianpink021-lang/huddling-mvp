// S1~S4. 임시 첫 화면 (docs/06_slices.md)
// 주소: /
// 종류 4개의 이름과 "찾아 둔 영상 N개", "분석한 영상 N개 · 언급 M건 · 확인됨 K건", "묶인 제품 P개 · 그중 영상 2개 이상 Q개"만 글자로 보여 준다. S7에서 진짜 첫 화면으로 바꾼다.
// 상태: ① 영상이 있음("찾아 둔 영상 N개") ② 아직 없음("영상을 모으는 중이에요")
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";

// 요청할 때마다 DB에서 새로 읽는다. cacheComponents 설정 때문에 <Suspense> 안에서 읽어야 한다.
async function CategoryList() {
  const supabase = await createClient();

  // 공개 키로 읽는다: 종류(누구나 읽기)와 종류마다 영상 수(보기)
  const [categoriesResult, countsResult] = await Promise.all([
    supabase.from("categories").select("id, name").order("sort_order"),
    supabase
      .from("category_video_counts")
      .select(
        "category_id, video_count, analyzed_count, mention_count, verified_count, product_count, multi_video_product_count",
      ),
  ]);

  const error = categoriesResult.error ?? countsResult.error;
  if (error) {
    return <p className="text-red-600">종류를 불러오지 못했어요: {error.message}</p>;
  }

  const counts = new Map((countsResult.data ?? []).map((row) => [row.category_id, row]));

  return (
    <ul className="divide-y divide-zinc-200 border-y border-zinc-200">
      {(categoriesResult.data ?? []).map((category) => {
        const row = counts.get(category.id);
        const videoCount = row?.video_count ?? 0;
        const analyzedCount = row?.analyzed_count ?? 0;
        const mentionCount = row?.mention_count ?? 0;
        const verifiedCount = row?.verified_count ?? 0;
        const productCount = row?.product_count ?? 0;
        const multiVideoCount = row?.multi_video_product_count ?? 0;
        return (
          <li key={category.id} className="flex justify-between gap-4 py-3">
            <span className="font-medium">{category.name}</span>
            <span className="text-right text-sm text-zinc-500">
              {videoCount > 0 ? `찾아 둔 영상 ${videoCount}개` : "영상을 모으는 중이에요"}
              {analyzedCount > 0 && (
                <span className="block">
                  분석한 영상 {analyzedCount}개 · 언급 {mentionCount}건 · 확인됨{" "}
                  {verifiedCount}건
                </span>
              )}
              {productCount > 0 && (
                <span className="block">
                  묶인 제품 {productCount}개 · 그중 영상 2개 이상 {multiVideoCount}개
                </span>
              )}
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
