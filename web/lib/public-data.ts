// 모두에게 같은 내용을 서버에 잠시 담아 두고(캐시) 다시 쓴다 (2026-12-18, 화면 이동이 느리다는 의견)
// - 담는 것: 종류 목록, 종류별 제품 순위, 제품 내용(좋은 점·아쉬운 점·영상). 데이터는 일주일에 한 번 바뀐다.
// - 담지 않는 것: 기기마다 다른 것(저장 상태, 신고 여부, 행동 기록, 내 리스트). 화면에서 매번 따로 읽는다.
// - 기간: 최대 10분 늦게 반영된다(PUBLIC_CACHE). 신고로 제품을 숨기면 PUBLIC_TAG 를 지워 바로 반영한다.
// - 링크에 prefetch={true}를 달면, 누르기 전에 이 내용까지 미리 받아 "불러오는 중…" 없이 바로 보인다.
// - DB가 실패하면 결과를 담지 않도록 에러를 던진다(화면에서 잡아서 "불러오지 못했어요"를 보여 준다).
import { cacheLife, cacheTag } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";

export const PUBLIC_TAG = "public-data";
const PUBLIC_CACHE = { stale: 300, revalidate: 600, expire: 86400 }; // 브라우저 5분, 서버 10분마다 새로 읽기, 하루 안 쓰면 버림
const MAX_PRODUCTS = 10; // 05_decisions.md 7번

function check<T>(result: { data: T; error: { message: string } | null }): T {
  if (result.error) throw new Error(result.error.message);
  return result.data;
}

// 첫 화면: 종류 목록 (닫힌 종류도 "준비 중"으로 보여야 한다)
export async function getCategories() {
  "use cache";
  cacheLife(PUBLIC_CACHE);
  cacheTag(PUBLIC_TAG);
  const rows = check(
    await createPublicClient().from("categories").select("id, slug, name, is_open").order("sort_order"),
  );
  return rows ?? [];
}

// 제품 목록: 종류와 언급 영상 수 순서의 제품 (닫혔거나 없는 종류면 category 가 null)
export async function getCategoryProducts(slug: string) {
  "use cache";
  cacheLife(PUBLIC_CACHE);
  cacheTag(PUBLIC_TAG);
  const supabase = createPublicClient();
  const category = check(
    await supabase.from("categories").select("id, name, is_open").eq("slug", slug).maybeSingle(),
  );
  if (!category || !category.is_open) return { category: null, products: [] };
  // 공개용 보기만 읽는다 (mentions·products 원래 표는 읽지 못한다)
  const products = check(
    await supabase
      .from("public_product_list")
      .select("product_id, display_name, video_count")
      .eq("category_id", category.id)
      .order("video_count", { ascending: false })
      .order("latest_video_at", { ascending: false })
      .limit(MAX_PRODUCTS),
  );
  return { category, products: products ?? [] };
}

// 제품 화면: 이름·언급 수, 문장, 영상 (없거나 숨긴 제품이면 product 가 null)
export async function getProductDetail(productId: number) {
  "use cache";
  cacheLife(PUBLIC_CACHE);
  cacheTag(PUBLIC_TAG);
  const supabase = createPublicClient();
  const [detail, points, videos] = await Promise.all([
    supabase
      .from("public_product_detail")
      .select("product_id, category_id, display_name, video_count")
      .eq("product_id", productId)
      .maybeSingle(),
    supabase
      .from("product_points")
      .select("id, kind, sentence, position, product_point_videos(count)")
      .eq("product_id", productId)
      .order("position"),
    supabase
      .from("public_product_videos")
      .select("video_id, title, channel_title, thumbnail_url, published_at, start_seconds")
      .eq("product_id", productId)
      .order("published_at", { ascending: false }),
  ]);
  return { product: check(detail), points: check(points) ?? [], videos: check(videos) ?? [] };
}
