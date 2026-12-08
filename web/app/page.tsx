// S1. 제품 목록 화면 (docs/slices.md)
// 주소: /
// 상태: ① 제품이 있음(목록) ② 제품이 없음("아직 제품이 없어요")
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";

// 요청할 때마다 DB에서 제품 목록을 새로 읽는다.
// cacheComponents 설정 때문에 <Suspense> 안에서 읽어야 한다.
async function ProductList() {
  const supabase = await createClient();
  const { data: products, error } = await supabase
    .from("products")
    .select("id, name, brand")
    .order("name", { ascending: true });

  if (error) {
    return (
      <p className="text-red-600">제품 목록을 불러오지 못했어요: {error.message}</p>
    );
  }

  if (!products || products.length === 0) {
    return <p className="text-zinc-500">아직 제품이 없어요</p>;
  }

  return (
    <ul className="divide-y divide-zinc-200 border-y border-zinc-200">
      {products.map((product) => (
        <li key={product.id} className="py-3">
          <p className="font-medium">{product.name}</p>
          <p className="text-sm text-zinc-500">{product.brand}</p>
        </li>
      ))}
    </ul>
  );
}

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-xl p-6">
      <h1 className="mb-4 text-xl font-bold">수분크림 목록</h1>
      <Suspense fallback={<p className="text-zinc-500">불러오는 중…</p>}>
        <ProductList />
      </Suspense>
    </main>
  );
}
