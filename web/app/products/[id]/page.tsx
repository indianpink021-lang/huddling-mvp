// S2. 제품 화면(임시) (docs/slices.md)
// 주소: /products/[id]
// 상태: ① 후기가 있음("모은 후기 N건 · ○월 ○일까지의 후기 기준")
//       ② 아직 모으지 않음("후기를 모으는 중이에요")
//       ③ 없는 제품 주소("찾을 수 없는 제품이에요")
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";

function formatDate(isoDate: string) {
  const [, month, day] = isoDate.split("-").map(Number);
  return `${month}월 ${day}일`;
}

// 주소의 제품 번호와 DB는 요청할 때 읽으므로 <Suspense> 안에서 읽는다.
async function ProductReviewSummary({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  if (!/^\d+$/.test(id)) {
    return <p className="text-zinc-500">찾을 수 없는 제품이에요</p>;
  }

  const supabase = await createClient();
  const { data: product, error } = await supabase
    .from("products")
    .select("id, name, brand, collected_at")
    .eq("id", Number(id))
    .maybeSingle();

  if (error) {
    return <p className="text-red-600">제품을 불러오지 못했어요: {error.message}</p>;
  }
  if (!product) {
    return <p className="text-zinc-500">찾을 수 없는 제품이에요</p>;
  }

  const header = (
    <div className="mb-4">
      <h1 className="text-xl font-bold">{product.name}</h1>
      <p className="text-sm text-zinc-500">{product.brand}</p>
    </div>
  );

  if (!product.collected_at) {
    return (
      <>
        {header}
        <p className="text-zinc-500">후기를 모으는 중이에요</p>
      </>
    );
  }

  const { count, error: countError } = await supabase
    .from("reviews")
    .select("id", { count: "exact", head: true })
    .eq("product_id", product.id);

  if (countError) {
    return (
      <>
        {header}
        <p className="text-red-600">후기 수를 불러오지 못했어요: {countError.message}</p>
      </>
    );
  }

  return (
    <>
      {header}
      <p>
        모은 후기 {count ?? 0}건 · {formatDate(product.collected_at)}까지의 후기 기준
      </p>
    </>
  );
}

export default function ProductPage({ params }: PageProps<"/products/[id]">) {
  return (
    <main className="mx-auto w-full max-w-xl p-6">
      <Suspense fallback={<p className="text-zinc-500">불러오는 중…</p>}>
        <ProductReviewSummary params={params} />
      </Suspense>
    </main>
  );
}
