// S8. 종류 목록: 언급 영상 수 순서로 제품을 본다 (docs/06_slices.md, 05_decisions.md 6·7·12번)
// 주소: /c/[slug]  (예: /c/moisture-cream)
// 상태: ① 제품이 있음 ② 열렸지만 제품이 없음 ③ 닫혔거나 없는 종류
// 모양: 반려생활처럼 긴 가로형 흰 카드를 쌓는다. 순위는 순위 배지로만 보여 준다(docs/07_design.md 9장).
import Link from "next/link";
import { cookies } from "next/headers";
import { after } from "next/server";
import { Suspense } from "react";
import { ANON_COOKIE, readAnonId } from "@/lib/anon-id";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { Count, EmptyState, LoadFailed, RankBadge, ui } from "../../ui";
import { HistoryBackButton } from "../../back-button";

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

  if (categoryError) return <LoadFailed what="종류를" error={categoryError} />;
  // ③ 닫혔거나 없는 종류
  if (!category || !category.is_open) {
    return (
      <EmptyState
        title="찾을 수 없는 종류예요"
        desc="아직 준비 중이거나 없는 종류예요. 열려 있는 다른 종류를 골라 주세요."
        action={{ href: "/start", label: "종류 고르러 가기" }}
      />
    );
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
      <h1 className={ui.title}>{category.name}</h1>
      <p className={`${ui.note} mt-1 mb-8`}>
        영상 내용을 분석해 우리가 센 숫자예요. 유튜브가 제공한 숫자가 아니에요.
      </p>
      {error ? (
        <LoadFailed what="제품을" error={error} />
      ) : !products || products.length === 0 ? (
        // ② 열렸지만 제품이 없음
        <EmptyState
          title="아직 보여 드릴 제품이 없어요"
          desc="영상 2개 이상에서 함께 나온 제품이 생기면 여기에 모여요."
          action={{ href: "/start", label: "다른 종류 보러 가기" }}
        />
      ) : (
        // ① 제품이 있음
        <ol className="space-y-4">
          {products.map((product, index) => (
            <li key={product.product_id}>
              <Link
                href={`/p/${product.product_id}`}
                className={`${ui.card} ${ui.cardHover} block text-ink active:scale-[0.99]`}
              >
                <RankBadge rank={index + 1} />
                <span className="mt-3 block text-[20px] font-extrabold leading-snug">{product.display_name}</span>
                <span className="mt-3 block">
                  <Count n={product.video_count} />
                </span>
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
    <main className={ui.page}>
      <div className="mb-4">
        <HistoryBackButton fallback="/start" />
      </div>
      <Suspense fallback={<p className="text-zinc-500">불러오는 중…</p>}>
        <CategoryProducts params={params} />
      </Suspense>
    </main>
  );
}
