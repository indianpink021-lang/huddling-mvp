"use server";
// S11. "사 볼래요"를 누르거나 취소한다 (docs/06_slices.md, 05_decisions.md 10·12번)
// 서버 함수는 화면을 거치지 않고도 불릴 수 있으므로, 익명 번호와 공개된 제품인지를 여기서 다시 확인한다.
import { cookies } from "next/headers";
import { revalidateTag } from "next/cache";
import { after } from "next/server";
import { PUBLIC_TAG } from "@/lib/public-data";
import { ANON_COOKIE, readAnonId } from "@/lib/anon-id";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export type BuyState = { active: boolean; error: boolean };

// 어디서 눌렀나: 제품 화면의 "리스트에 저장하기" 또는 제품 목록 카드의 저장 아이콘(2026-12-18)
// 행동 기록 detail: 제품 화면은 지금처럼 "on"/"off", 목록은 "on:list"/"off:list"
export type BuyFrom = "product" | "list";

// 화면이 "누름으로 바꿔 줘" 또는 "취소로 바꿔 줘"를 보낸다. 같은 요청이 두 번 와도 결과가 같다.
export async function setBuyIntent(productId: number, prev: BuyState, from: BuyFrom = "product"): Promise<BuyState> {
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

  // 행동 기록 "사 볼래요를 누르거나 취소했다": 답을 보낸 뒤에 적는다(누른 사람이 기다리지 않게, 2026-12-18 2차 테스트)
  after(async () => {
    const { error: eventError } = await admin.from("events").insert({
      anon_id: anonId,
      kind: "buy_intent",
      category_id: product.category_id,
      product_id: productId,
      detail: (next ? "on" : "off") + (from === "list" ? ":list" : ""),
    });
    if (eventError) console.error("행동 기록을 저장하지 못했어요:", eventError.message);
  });

  return { active: next, error: false };
}

// ---------------------------------------------------------------------------
// S12. "정보가 틀렸어요"를 누른다 (docs/06_slices.md, 05_decisions.md 11번)
// 같은 익명 번호는 한 제품에 한 번만 저장한다. 서로 다른 번호 3건이 되면 제품을 숨긴다.

const HIDE_AFTER_REPORTS = 3; // 05_decisions.md 11번 (가정)

export type ReportState = { reported: boolean; error: boolean };

export async function reportProduct(productId: number, prev: ReportState): Promise<ReportState> {
  if (prev.reported) return prev; // 이미 누른 기기는 다시 저장하지 않는다
  const failed = { reported: false, error: true };

  const anonId = readAnonId((await cookies()).get(ANON_COOKIE)?.value);
  if (!anonId || !Number.isInteger(productId)) return failed;

  const { data: product } = await (await createClient())
    .from("public_product_detail")
    .select("product_id, category_id")
    .eq("product_id", productId)
    .maybeSingle();
  if (!product) return failed;

  const admin = createAdminClient();
  // 익명 번호 × 제품마다 한 줄. 이미 있으면 아무것도 하지 않는다.
  const { data: inserted, error } = await admin
    .from("reports")
    .upsert({ anon_id: anonId, product_id: productId }, { onConflict: "anon_id,product_id", ignoreDuplicates: true })
    .select("anon_id");
  if (error) {
    console.error("신고를 저장하지 못했어요:", error.message);
    return failed;
  }
  if (!inserted || inserted.length === 0) return { reported: true, error: false }; // 이 기기는 전에 이미 신고했다

  // 행동 기록 "정보가 틀렸어요를 눌렀다" (새로 저장됐을 때만)
  const { error: eventError } = await admin.from("events").insert({
    anon_id: anonId,
    kind: "report",
    category_id: product.category_id,
    product_id: productId,
  });
  if (eventError) console.error("행동 기록을 저장하지 못했어요:", eventError.message);

  // 서로 다른 번호의 신고 수를 세고, 3건 이상이면 숨긴다(이미 숨긴 제품은 그대로).
  const { count, error: countError } = await admin
    .from("reports")
    .select("anon_id", { count: "exact", head: true })
    .eq("product_id", productId);
  if (countError) {
    console.error("신고 수를 세지 못했어요:", countError.message);
  } else if ((count ?? 0) >= HIDE_AFTER_REPORTS) {
    const { error: hideError } = await admin
      .from("products")
      .update({ hidden_at: new Date().toISOString() })
      .eq("id", productId)
      .is("hidden_at", null);
    if (hideError) console.error("제품을 숨기지 못했어요:", hideError.message);
    // 서버에 담아 둔 제품 목록·제품 내용을 낡은 것으로 표시해, 숨긴 제품이 곧바로 빠지게 한다(lib/public-data.ts).
    // "max": 바로 다음 요청이 새로 읽기를 시작하고, 그 뒤부터는 숨긴 제품이 보이지 않는다. 지금 보고 있는 화면은 그대로 둔다.
    else revalidateTag(PUBLIC_TAG, "max");
  }

  return { reported: true, error: false };
}
