// S8. 종류 목록: 언급 영상 수 순서로 제품을 본다 (docs/06_slices.md, 05_decisions.md 6·7·12번)
// 주소: /c/[slug]  (예: /c/moisture-cream)
// 상태: ① 제품이 있음 ② 열렸지만 제품이 없음 ③ 닫혔거나 없는 종류
// 모양: 반려생활처럼 긴 가로형 카드. 제품 사진 대신 코랄핑크 바탕과 큰 글씨를 쓴다(docs/07_design.md).
import Link from "next/link";
import { cookies } from "next/headers";
import { after } from "next/server";
import { Suspense } from "react";
import { ANON_COOKIE, readAnonId } from "@/lib/anon-id";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const MAX_PRODUCTS = 10; // 05_decisions.md 7번

// 행동 기록 "종류를 열었다"를 화면을 보낸 뒤에 저장한다(화면이 늦어지지 않게).
function logCategoryOpen(anonId: string | null, categoryId: number) {
  if (!anonId) return;
  after(async () => {
    const { error } = await createAdminClient()
      .from("events")
      .insert({ anon_id: anonId, kind: "category_open", category_id: categoryId });
    if (error) console.error("행동 기록을 저장하지 못했어요:", error.message);
  });
}

// 요청할 때마다 DB에서 새로 읽는다. cacheComponents 설정 때문에 <Suspense> 안에서 읽어야 한다.
async function CategoryProducts({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const supabase = await createClient();

  // 공개 키로 읽는다: 종류는 누구나 읽을 수 있다(S1의 규칙)
  const { data: category, error: categoryError } = await supabase
    .from("categories")
    .select("id, name, is_open")
    .eq("slug", slug)
    .maybeSingle();

  if (categoryError) {
    return <p className="text-red-600">종류를 불러오지 못했어요: {categoryError.message}</p>;
  }
  // ③ 닫혔거나 없는 종류
  if (!category || !category.is_open) {
    return <p className="text-zinc-500">찾을 수 없는 종류예요.</p>;
  }

  // 공개 키로 읽는다: 공개용 보기만 (mentions·products 원래 표는 읽지 못한다)
  const { data: products, error } = await supabase
    .from("public_product_list")
    .select("product_id, display_name, video_count")
    .eq("category_id", category.id)
    .order("video_count", { ascending: false })
    .order("latest_video_at", { ascending: false })
    .limit(MAX_PRODUCTS);

  logCategoryOpen(readAnonId((await cookies()).get(ANON_COOKIE)?.value), category.id);

  return (
    <>
      <h1 className="text-[26px] font-extrabold tracking-tight">{category.name}</h1>
      <p className="mt-1 mb-6 text-[13px] text-zinc-500">
        영상 내용을 분석해 우리가 센 숫자예요. 유튜브가 제공한 숫자가 아니에요.
      </p>
      {error ? (
        <p className="text-red-600">제품을 불러오지 못했어요: {error.message}</p>
      ) : !products || products.length === 0 ? (
        // ② 열렸지만 제품이 없음
        <p className="rounded-2xl bg-zinc-50 p-6 text-center text-zinc-500">
          아직 2개 이상의 영상에서 나온 제품이 없어요.
        </p>
      ) : (
        // ① 제품이 있음
        <ol className="space-y-3">
          {products.map((product, index) => (
            <li key={product.product_id}>
              <Link
                href={`/p/${product.product_id}`}
                className="flex min-h-32 flex-col justify-between gap-4 rounded-2xl bg-coral p-5 text-ink transition hover:brightness-105 active:scale-[0.99]"
              >
                <span className="flex items-center justify-between gap-3">
                  <span className="text-sm font-bold">{index + 1}위</span>
                  <span className="shrink-0 rounded-full bg-paper px-3 py-1 text-sm font-semibold">
                    영상 {product.video_count}개에서 언급
                  </span>
                </span>
                <span className="text-xl font-extrabold leading-snug">{product.display_name}</span>
              </Link>
            </li>
          ))}
        </ol>
      )}
    </>
  );
}

export default function CategoryPage({ params }: PageProps<"/c/[slug]">) {
  return (
    <main className="mx-auto w-full max-w-xl px-5 pb-10 pt-6">
      <Link href="/" className="mb-5 inline-block text-sm font-medium text-zinc-600 hover:underline">
        ← 종류 고르기
      </Link>
      <Suspense fallback={<p className="text-zinc-500">불러오는 중…</p>}>
        <CategoryProducts params={params} />
      </Suspense>
    </main>
  );
}
