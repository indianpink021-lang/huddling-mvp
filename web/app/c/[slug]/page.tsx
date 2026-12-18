// S8. 종류 목록: 언급 영상 수 순서로 제품을 본다 (docs/06_slices.md, 05_decisions.md 6·7·12번)
// 주소: /c/[slug]  (예: /c/moisture-cream)
// 상태: ① 제품이 있음 ② 열렸지만 제품이 없음 ③ 닫혔거나 없는 종류
// 모양: 반려생활처럼 긴 가로형 흰 카드를 쌓는다. 순위는 순위 배지로만 보여 준다(docs/07_design.md 9장).
import Link from "next/link";
import { cookies } from "next/headers";
import { after, connection } from "next/server";
import { Suspense, cache } from "react";
import { ANON_COOKIE, readAnonId } from "@/lib/anon-id";
import { getCategoryProducts } from "@/lib/public-data";
import { createAdminClient } from "@/lib/supabase/admin";
import { Count, EmptyState, HomeLink, LoadFailed, RankBadge, ui } from "../../ui";
import { HistoryBackButton } from "../../back-button";
import { SaveIconButton } from "./save-icon-button";

// 이 기기의 익명 번호 (쿠키). 기기마다 달라서 담아 두지 않고 매번 읽는다.
const getAnonId = cache(async () => readAnonId((await cookies()).get(ANON_COOKIE)?.value));

// 행동 기록 "종류를 열었다"를 화면을 보낸 뒤에 저장한다(화면이 늦어지지 않게).
// 미리 받기(prefetch)에는 들어가지 않고, 실제로 화면을 열었을 때만 남는다.
async function LogCategoryOpen({ categoryId }: { categoryId: number }) {
  // 실제로 화면을 열 때만 돈다. 미리 받기(prefetch)·미리 만들기에서는 돌지 않아 기록이 잘못 남지 않는다
  await connection();
  const anonId = await getAnonId();
  if (anonId) {
    after(async () => {
      const { error } = await createAdminClient()
        .from("events")
        .insert({ anon_id: anonId, kind: "category_open", category_id: categoryId });
      if (error) console.error("행동 기록을 저장하지 못했어요:", error.message);
    });
  }
  return null;
}

// 카드 저장 아이콘의 처음 상태: 이 기기가 저장한 제품 (서버가 비밀 키로 읽는다. 공개 키로는 읽을 수 없다)
// 카드 10개가 각각 부르지만 한 번만 읽는다(같은 요청 안에서 결과를 나눠 쓴다).
const getSavedIds = cache(async (idsKey: string) => {
  const anonId = await getAnonId();
  const saved = new Set<number>();
  if (!anonId || !idsKey) return saved;
  const { data, error } = await createAdminClient()
    .from("buy_intents")
    .select("product_id")
    .eq("anon_id", anonId)
    .eq("active", true)
    .in("product_id", idsKey.split(",").map(Number));
  if (error) console.error("저장 상태를 불러오지 못했어요:", error.message);
  for (const i of data ?? []) saved.add(i.product_id);
  return saved;
});

async function SavedIcon({ productId, productName, idsKey }: { productId: number; productName: string; idsKey: string }) {
  const saved = await getSavedIds(idsKey);
  return <SaveIconButton productId={productId} productName={productName} initialActive={saved.has(productId)} />;
}

// 종류·순위는 모두에게 같아서 서버에 담아 둔 것을 쓴다(lib/public-data.ts, 최대 10분 늦게 반영).
// 첫 화면 링크가 미리 받아 두므로 누르면 바로 보인다. 저장 아이콘 상태와 행동 기록만 열 때 따로 읽는다.
async function CategoryProducts({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;

  let data;
  try {
    data = await getCategoryProducts(slug);
  } catch (error) {
    return <LoadFailed what="제품을" error={error as Error} />;
  }
  const { category, products } = data;

  // ③ 닫혔거나 없는 종류
  if (!category) {
    return (
      <EmptyState
        title="찾을 수 없는 종류예요"
        desc="아직 준비 중이거나 없는 종류예요. 열려 있는 다른 종류를 골라 주세요."
        action={{ href: "/start", label: "종류 고르러 가기" }}
      />
    );
  }

  const idsKey = products.map((p) => p.product_id).join(",");

  return (
    <>
      <Suspense fallback={null}>
        <LogCategoryOpen categoryId={category.id} />
      </Suspense>
      <h1 className={ui.title}>{category.name}</h1>
      <p className={`${ui.note} mt-1 mb-8`}>
        영상 내용을 분석해 우리가 센 숫자예요. 유튜브가 제공한 숫자가 아니에요.
      </p>
      {products.length === 0 ? (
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
            <li key={product.product_id} className="relative">
              {/* prefetch: 누르기 전에 제품 화면 내용까지 미리 받아 둔다(바로 보이게) */}
              <Link
                href={`/p/${product.product_id}`}
                prefetch={true}
                className={`${ui.card} ${ui.cardHover} block text-ink active:scale-[0.99]`}
              >
                <RankBadge rank={index + 1} />
                <span className="mt-3 block text-[20px] font-extrabold leading-snug">{product.display_name}</span>
                <span className="mt-3 block">
                  <Count n={product.video_count} />
                </span>
              </Link>
              {/* 카드 안 링크 속에 버튼을 넣을 수 없어서, 카드 위에 따로 얹는다. 순위 배지와 같은 줄 오른쪽 끝이라 이름과 겹치지 않는다
                  저장 상태는 기기마다 달라서 따로 읽는다. 읽는 동안은 빈 북마크(누를 수 없음)로 보인다 */}
              <div className="absolute right-3 top-3">
                <Suspense
                  fallback={
                    <SaveIconButton
                      productId={product.product_id}
                      productName={product.display_name}
                      initialActive={false}
                      loading
                    />
                  }
                >
                  <SavedIcon productId={product.product_id} productName={product.display_name} idsKey={idsKey} />
                </Suspense>
              </div>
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
      {/* 첫 화면(/start)이 아닌 화면에는 늘 "첫 화면" 링크를 둔다 (docs/07_design.md 8장) */}
      <div className="mb-4 flex items-center justify-between">
        <HistoryBackButton fallback="/start" />
        <HomeLink className="-mr-3" />
      </div>
      <Suspense fallback={<p className="text-zinc-500">불러오는 중…</p>}>
        <CategoryProducts params={params} />
      </Suspense>
    </main>
  );
}
