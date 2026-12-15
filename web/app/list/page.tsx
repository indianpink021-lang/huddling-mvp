// 내 리스트: "리스트에 저장하기"를 누른 제품을 모아 본다 (2026-12-15 추가, 05_decisions.md 10번 고침)
// 주소: /list
// 로그인이 없어서 이 기기(쿠키의 익명 번호)에 저장한 것만 보인다. 다른 기기나 쿠키를 지우면 보이지 않는다.
// 상태: ① 저장한 제품이 있음 ② 저장한 제품이 없음
// 모양: 종류 목록과 같은 흰 카드를 최근에 저장한 순서로 쌓는다(docs/07_design.md 9장).
import Link from "next/link";
import { cookies } from "next/headers";
import { Suspense } from "react";
import { ANON_COOKIE, readAnonId } from "@/lib/anon-id";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { BackButton, Count, ui } from "../ui";

// 요청할 때마다 DB에서 새로 읽는다. cacheComponents 설정 때문에 <Suspense> 안에서 읽어야 한다.
async function SavedProducts() {
  const anonId = readAnonId((await cookies()).get(ANON_COOKIE)?.value);

  // 저장한 제품 번호: buy_intents는 공개 키로 읽지 못하므로 서버가 비밀 키로 이 기기 것만 읽는다
  let savedIds: number[] = [];
  if (anonId) {
    const { data, error } = await createAdminClient()
      .from("buy_intents")
      .select("product_id")
      .eq("anon_id", anonId)
      .eq("active", true)
      .order("updated_at", { ascending: false });
    if (error) return <p className="text-red-600">리스트를 불러오지 못했어요: {error.message}</p>;
    savedIds = (data ?? []).map((row) => Number(row.product_id));
  }

  // 제품 이름·언급 수: 공개용 보기로 읽는다. 숨겨졌거나 닫힌 종류의 제품은 여기서 빠진다.
  let products: { product_id: number; display_name: string; video_count: number }[] = [];
  if (savedIds.length > 0) {
    const { data, error } = await (await createClient())
      .from("public_product_detail")
      .select("product_id, display_name, video_count")
      .in("product_id", savedIds);
    if (error) return <p className="text-red-600">리스트를 불러오지 못했어요: {error.message}</p>;
    // 최근에 저장한 순서를 지킨다
    const byId = new Map((data ?? []).map((p) => [Number(p.product_id), p]));
    products = savedIds.flatMap((id) => {
      const p = byId.get(id);
      return p ? [{ product_id: id, display_name: p.display_name, video_count: p.video_count }] : [];
    });
  }

  // ② 저장한 제품이 없음
  if (products.length === 0) {
    return (
      <div className={`${ui.card} text-center`}>
        <p className="text-[16px] font-semibold">아직 저장한 제품이 없어요</p>
        <p className={`${ui.desc} mt-2`}>제품 화면에서 &lsquo;리스트에 저장하기&rsquo;를 누르면 여기에 모여요.</p>
        <Link href="/" className={`${ui.secondaryButton} mt-6`}>
          제품 보러 가기
        </Link>
      </div>
    );
  }

  // ① 저장한 제품이 있음
  return (
    <ol className="space-y-4">
      {products.map((product) => (
        <li key={product.product_id}>
          <Link
            href={`/p/${product.product_id}`}
            className={`${ui.card} block text-ink transition hover:bg-zinc-50 active:scale-[0.99]`}
          >
            <span className="block text-[20px] font-extrabold leading-snug">{product.display_name}</span>
            <span className="mt-3 block">
              <Count n={product.video_count} />
            </span>
          </Link>
        </li>
      ))}
    </ol>
  );
}

export default function ListPage() {
  return (
    <main className={ui.page}>
      <BackButton href="/" label="종류 고르기로 돌아가기" />
      <h1 className={ui.title}>내 리스트</h1>
      <p className={`${ui.desc} mb-8`}>이 기기에서 저장한 제품이에요. 최근에 저장한 순서로 보여요.</p>
      <Suspense fallback={<p className="text-zinc-500">불러오는 중…</p>}>
        <SavedProducts />
      </Suspense>
    </main>
  );
}
