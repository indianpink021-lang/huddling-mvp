"use server";
// S11. "사 볼래요"를 누르거나 취소한다 (docs/06_slices.md, 05_decisions.md 10·12번)
// 서버 함수는 화면을 거치지 않고도 불릴 수 있으므로, 익명 번호와 공개된 제품인지를 여기서 다시 확인한다.
import { cookies } from "next/headers";
import { ANON_COOKIE, readAnonId } from "@/lib/anon-id";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export type BuyState = { active: boolean; error: boolean };

// 화면이 "누름으로 바꿔 줘" 또는 "취소로 바꿔 줘"를 보낸다. 같은 요청이 두 번 와도 결과가 같다.
export async function setBuyIntent(productId: number, prev: BuyState): Promise<BuyState> {
  const next = !prev.active;
  const failed = { active: prev.active, error: true };

  const anonId = readAnonId((await cookies()).get(ANON_COOKIE)?.value);
  if (!anonId || !Number.isInteger(productId)) return failed;

  const { data: product } = await (await createClient())
    .from("public_product_detail")
    .select("product_id, category_id")
    .eq("product_id", productId)
    .maybeSingle();
  if (!product) return failed;

  const admin = createAdminClient();
  // 익명 번호 × 제품마다 한 줄: 있으면 바꾸고 없으면 만든다
  const { error } = await admin
    .from("buy_intents")
    .upsert(
      { anon_id: anonId, product_id: productId, active: next, updated_at: new Date().toISOString() },
      { onConflict: "anon_id,product_id" },
    );
  if (error) {
    console.error("사 볼래요를 저장하지 못했어요:", error.message);
    return failed;
  }

  // 행동 기록 "사 볼래요를 누르거나 취소했다"
  const { error: eventError } = await admin.from("events").insert({
    anon_id: anonId,
    kind: "buy_intent",
    category_id: product.category_id,
    product_id: productId,
    detail: next ? "on" : "off",
  });
  if (eventError) console.error("행동 기록을 저장하지 못했어요:", eventError.message);

  return { active: next, error: false };
}
