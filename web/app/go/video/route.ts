// S10. 영상·장면 링크를 누르면 기록을 남긴 뒤 유튜브로 보낸다 (docs/06_slices.md, 05_decisions.md 3·12번)
// 주소: /go/video?p=제품번호&v=유튜브영상번호
// - 그 제품에 공개된 영상인지 공개용 보기로 확인한 뒤에만 보낸다(엉뚱한 주소로 보내는 데 쓰이지 않게).
// - 3분 넘는 영상이고 장면 시각이 있으면 그 시각부터 재생되는 주소로 보낸다.
import { cookies } from "next/headers";
import { after, NextResponse, type NextRequest } from "next/server";
import { ANON_COOKIE, readAnonId } from "@/lib/anon-id";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const notFound = () =>
  new NextResponse("찾을 수 없는 영상이에요.", {
    status: 404,
    headers: { "content-type": "text/plain; charset=utf-8" },
  });

export async function GET(request: NextRequest) {
  const productParam = request.nextUrl.searchParams.get("p") ?? "";
  const videoId = request.nextUrl.searchParams.get("v") ?? "";
  if (!/^\d+$/.test(productParam) || !/^[\w-]{6,20}$/.test(videoId)) return notFound();
  const productId = Number(productParam);

  // 공개 키로 확인한다: 이 제품의 공개 영상 목록에 있는지 + 장면 시각
  const supabase = await createClient();
  const [videoResult, productResult] = await Promise.all([
    supabase
      .from("public_product_videos")
      .select("video_id, start_seconds")
      .eq("product_id", productId)
      .eq("video_id", videoId)
      .maybeSingle(),
    supabase.from("public_product_detail").select("category_id").eq("product_id", productId).maybeSingle(),
  ]);
  const video = videoResult.data;
  if (!video || !productResult.data) return notFound();

  const isScene = video.start_seconds !== null;
  const youtubeUrl = new URL("https://www.youtube.com/watch");
  youtubeUrl.searchParams.set("v", video.video_id);
  if (isScene) youtubeUrl.searchParams.set("t", `${video.start_seconds}s`);

  // 행동 기록 "영상이나 장면을 눌렀다"를 보낸 뒤에 저장한다(유튜브로 가는 것이 늦어지지 않게).
  const anonId = readAnonId((await cookies()).get(ANON_COOKIE)?.value);
  const categoryId = productResult.data.category_id;
  if (anonId) {
    after(async () => {
      const { error } = await createAdminClient().from("events").insert({
        anon_id: anonId,
        kind: "video_click",
        category_id: categoryId,
        product_id: productId,
        video_id: video.video_id,
        detail: isScene ? "scene" : "video", // 장면 바로 가기인지, 영상 처음부터인지
      });
      if (error) console.error("행동 기록을 저장하지 못했어요:", error.message);
    });
  }

  return NextResponse.redirect(youtubeUrl, 307);
}
