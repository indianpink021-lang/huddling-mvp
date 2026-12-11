// S11. "다이소몰에서 성분 보기"를 누르면 기록을 남긴 뒤 다이소몰 검색 결과로 보낸다 (docs/06_slices.md, 05_decisions.md 9·12번)
// 주소: /go/mall?p=제품번호
// 공개된 제품인지 확인한 뒤, 그 제품의 대표 이름으로 만든 다이소몰 주소로만 보낸다.
import { cookies } from "next/headers";
import { after, NextResponse, type NextRequest } from "next/server";
import { ANON_COOKIE, readAnonId } from "@/lib/anon-id";
import { daisoMallSearchUrl } from "@/lib/daiso-mall";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const productParam = request.nextUrl.searchParams.get("p") ?? "";
  const product = /^\d+$/.test(productParam)
    ? (
        await (await createClient())
          .from("public_product_detail")
          .select("product_id, category_id, display_name")
          .eq("product_id", Number(productParam))
          .maybeSingle()
      ).data
    : null;
  if (!product) {
    return new NextResponse("찾을 수 없는 제품이에요.", {
      status: 404,
      headers: { "content-type": "text/plain; charset=utf-8" },
    });
  }

  // 행동 기록 "다이소몰 링크를 눌렀다"를 보낸 뒤에 저장한다(다이소몰로 가는 것이 늦어지지 않게).
  const anonId = readAnonId((await cookies()).get(ANON_COOKIE)?.value);
  if (anonId) {
    after(async () => {
      const { error } = await createAdminClient().from("events").insert({
        anon_id: anonId,
        kind: "mall_click",
        category_id: product.category_id,
        product_id: product.product_id,
      });
      if (error) console.error("행동 기록을 저장하지 못했어요:", error.message);
    });
  }

  return NextResponse.redirect(daisoMallSearchUrl(product.display_name), 307);
}
