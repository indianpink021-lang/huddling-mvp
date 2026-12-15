// S9. 제품 화면: 영상들이 말한 좋은 점·아쉬운 점과 영상 목록을 본다 (docs/06_slices.md, 05_decisions.md 7·8번)
// S12. 맨 아래에 "정보가 틀렸어요" 버튼을 둔다 (05_decisions.md 11번)
// S11. 아래쪽에 "다이소몰에서 성분 보기" 링크와 "사 볼래요" 버튼을 둔다 (05_decisions.md 9·10번)
// S10. 영상마다 "영상 보기" 또는 "○분 ○초 장면 보기" 링크를 단다 (05_decisions.md 3번)
// 주소: /p/[id]  (예: /p/4)
// 모양: 맨 위 코랄핑크 카드에 이름과 언급 수를 또렷하게, 나머지는 흰 바탕에 담백하게(docs/07_design.md)
// 상태: ① 문장이 있음 ② 같은 말을 한 영상이 2개 이상인 문장이 없음(영상 목록은 보임) ③ 없거나 숨긴 제품
import Image from "next/image";
import Link from "next/link";
import { cookies } from "next/headers";
import { after } from "next/server";
import { Suspense } from "react";
import { ANON_COOKIE, readAnonId } from "@/lib/anon-id";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { BuyButton } from "./buy-button";
import { ReportButton } from "./report-button";

type Kind = "good" | "bad";
const KIND_TITLE: Record<Kind, string> = {
  good: "영상에서 좋다고 한 점",
  bad: "영상에서 아쉽다고 한 점",
};
const KIND_MARK: Record<Kind, string> = { good: "👍", bad: "🤔" };

// 3분 넘는 영상은 장면 시각이 있다(보기에서 3분 이하는 항상 비어 있다)
const sceneLabel = (seconds: number | null) =>
  seconds === null ? "영상 보기" : `${Math.floor(seconds / 60)}분 ${seconds % 60}초 장면 보기`;

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString("ko-KR", { timeZone: "Asia/Seoul" });

// 행동 기록 "제품 화면을 열었다"를 화면을 보낸 뒤에 저장한다(화면이 늦어지지 않게).
function logProductOpen(anonId: string | null, productId: number, categoryId: number) {
  if (!anonId) return;
  after(async () => {
    const { error } = await createAdminClient()
      .from("events")
      .insert({ anon_id: anonId, kind: "product_open", product_id: productId, category_id: categoryId });
    if (error) console.error("행동 기록을 저장하지 못했어요:", error.message);
  });
}

function NotFound() {
  return <p className="text-zinc-500">찾을 수 없는 제품이에요.</p>;
}

// 요청할 때마다 DB에서 새로 읽는다. cacheComponents 설정 때문에 <Suspense> 안에서 읽어야 한다.
async function ProductDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) return <NotFound />;
  const productId = Number(id);

  // 공개 키로 읽는다: 공개용 보기 2개와 문장 표만 (AI 원래 답은 읽지 못한다)
  const supabase = await createClient();
  const [detailResult, pointsResult, videosResult] = await Promise.all([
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

  const error = detailResult.error ?? pointsResult.error ?? videosResult.error;
  if (error) return <p className="text-red-600">제품을 불러오지 못했어요: {error.message}</p>;

  const product = detailResult.data;
  // ③ 없거나 숨긴 제품 (닫힌 종류이거나 영상 2개 미만이어도 여기에 온다)
  if (!product) return <NotFound />;

  const anonId = readAnonId((await cookies()).get(ANON_COOKIE)?.value);
  logProductOpen(anonId, product.product_id, product.category_id);

  // "사 볼래요" 처음 상태: 이 기기의 익명 번호로 서버가 비밀 키로 읽는다(공개 키로는 읽을 수 없다)
  // "정보가 틀렸어요" 처음 상태도 같은 방법으로 읽는다(다른 사람의 신고 수는 읽지 않는다)
  let buyActive = false;
  let reported = false;
  if (anonId) {
    const admin = createAdminClient();
    const [{ data: intent }, { data: report }] = await Promise.all([
      admin
        .from("buy_intents")
        .select("active")
        .eq("anon_id", anonId)
        .eq("product_id", product.product_id)
        .maybeSingle(),
      admin
        .from("reports")
        .select("anon_id")
        .eq("anon_id", anonId)
        .eq("product_id", product.product_id)
        .maybeSingle(),
    ]);
    buyActive = intent?.active ?? false;
    reported = report !== null;
  }

  // 문장마다 그 말을 한 영상 수. 2개 이상인 문장만 보여 준다(05_decisions.md 7번).
  const points = (pointsResult.data ?? [])
    .map((p) => ({ ...p, videoCount: p.product_point_videos[0]?.count ?? 0 }))
    .filter((p) => p.videoCount >= 2);
  const videos = videosResult.data ?? [];

  return (
    <>
      <header className="rounded-2xl bg-coral p-6 text-ink">
        <h1 className="text-[24px] font-extrabold leading-snug tracking-tight">{product.display_name}</h1>
        <p className="mt-4 inline-block rounded-full bg-paper px-3 py-1 text-sm font-semibold">
          영상 {product.video_count}개에서 언급
        </p>
      </header>
      <p className="mt-2 mb-8 text-[13px] text-zinc-500">
        영상 내용을 분석해 우리가 센 숫자예요. 유튜브가 제공한 숫자가 아니에요.
      </p>

      {points.length === 0 ? (
        // ② 문장이 없음
        <p className="mb-8 rounded-2xl bg-zinc-50 p-5 text-center text-zinc-500">
          영상들이 공통으로 말한 점은 아직 없어요.
        </p>
      ) : (
        // ① 문장이 있음
        (["good", "bad"] as const).map((kind) => {
          const list = points.filter((p) => p.kind === kind);
          if (list.length === 0) return null;
          return (
            <section key={kind} className="mb-6 rounded-2xl border border-zinc-200 p-5">
              <h2 className="mb-3 text-[17px] font-bold">
                <span aria-hidden="true">{KIND_MARK[kind]} </span>
                {KIND_TITLE[kind]}
              </h2>
              <ul className="space-y-2.5">
                {list.map((p) => (
                  <li key={p.id} className="flex items-start justify-between gap-3 leading-relaxed">
                    <span>{p.sentence}</span>
                    <span className="mt-0.5 shrink-0 rounded-full bg-zinc-100 px-2 py-0.5 text-xs font-medium text-zinc-600">
                      영상 {p.videoCount}개
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          );
        })
      )}

      <section className="mt-10">
        <h2 className="mb-2 text-[17px] font-bold">이 제품을 언급한 영상 {videos.length}개</h2>
        <ul className="divide-y divide-zinc-100">
          {videos.map((v) => (
            <li key={v.video_id} className="flex gap-3 py-3">
              {v.thumbnail_url && (
                // 유튜브가 준 썸네일 주소를 그대로 쓴다(05_decisions.md 8번). 우리 서버에서 가공·저장하지 않는다.
                <Image
                  src={v.thumbnail_url}
                  alt=""
                  width={120}
                  height={68}
                  unoptimized
                  className="h-[68px] w-[120px] shrink-0 rounded-lg object-cover"
                />
              )}
              <div className="min-w-0">
                <p className="line-clamp-2 font-medium leading-snug">{v.title}</p>
                <p className="text-sm text-zinc-500">
                  {v.channel_title} · {formatDate(v.published_at)}
                </p>
                {/* 우리 서버(/go/video)에 기록을 남긴 뒤 유튜브로 간다. 새 창으로 연다.
                    <Link>는 미리 받아 오기 때문에 누르지 않아도 기록이 생길 수 있어 보통 링크를 쓴다. */}
                <a
                  href={`/go/video?p=${product.product_id}&v=${encodeURIComponent(v.video_id)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-1.5 inline-block text-sm font-semibold underline underline-offset-2 hover:text-zinc-600"
                >
                  {sceneLabel(v.start_seconds)} ↗
                </a>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-10 space-y-3">
        {/* 우리 서버(/go/mall)에 기록을 남긴 뒤 다이소몰 검색 결과로 간다. 새 창으로 연다. */}
        <a
          href={`/go/mall?p=${product.product_id}`}
          target="_blank"
          rel="noopener noreferrer"
          className="block w-full rounded-xl border border-zinc-300 bg-paper px-4 py-3.5 text-center font-semibold hover:bg-zinc-50"
        >
          다이소몰에서 성분 보기 ↗
        </a>
        <BuyButton productId={product.product_id} initialActive={buyActive} />
      </section>

      <section className="mt-12 border-t border-zinc-100 pt-5">
        <ReportButton productId={product.product_id} initialReported={reported} />
      </section>
    </>
  );
}

export default function ProductPage({ params }: PageProps<"/p/[id]">) {
  return (
    <main className="mx-auto w-full max-w-xl px-5 pb-10 pt-6">
      <Link href="/" className="mb-5 inline-block text-sm font-medium text-zinc-600 hover:underline">
        ← 종류 고르기
      </Link>
      <Suspense fallback={<p className="text-zinc-500">불러오는 중…</p>}>
        <ProductDetail params={params} />
      </Suspense>
    </main>
  );
}
