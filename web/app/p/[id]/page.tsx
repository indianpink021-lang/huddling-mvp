// S9. 제품 화면: 영상들이 말한 좋은 점·아쉬운 점과 영상 목록을 본다 (docs/06_slices.md, 05_decisions.md 7·8번)
// S12. 맨 아래에 "정보가 틀렸어요" 버튼을 둔다 (05_decisions.md 11번)
// S11. 아래쪽에 "다이소몰에서 성분 보기" 링크와 "사 볼래요" 버튼을 둔다 (05_decisions.md 9·10번)
// S10. 영상마다 "영상 보기" 또는 "○분 ○초 장면 보기" 링크를 단다 (05_decisions.md 3번)
// 주소: /p/[id]  (예: /p/4)
// 모양: 맨 위 카드에 이름과 큰 숫자, 좋은 점·아쉬운 점은 흰 카드, 맨 아래 핵심 버튼 하나(docs/07_design.md 9장)
// 상태: ① 문장이 있음 ② 같은 말을 한 영상이 2개 이상인 문장이 없음(영상 목록은 보임) ③ 없거나 숨긴 제품
import Image from "next/image";
import { cookies } from "next/headers";
import { after, connection } from "next/server";
import { Suspense, cache } from "react";
import { ANON_COOKIE, readAnonId } from "@/lib/anon-id";
import { getProductDetail } from "@/lib/public-data";
import { createAdminClient } from "@/lib/supabase/admin";
import { BuyButton } from "./buy-button";
import { ReportButton } from "./report-button";
import { Count, EmptyState, HomeLink, LoadFailed, ui } from "../../ui";
import { HistoryBackButton } from "../../back-button";

type Kind = "good" | "bad";
const KIND_TITLE: Record<Kind, string> = {
  good: "영상에서 좋다고 한 점",
  bad: "영상에서 아쉽다고 한 점",
};
// 좋은 점·아쉬운 점 아이콘 (2026-12-16 function-icons의 '따봉'으로 바꿈)
// 가는 외곽선(1.35) + 손목 칸 한 곳만 코랄로 채운다. 아쉬운 점은 같은 그림을 위아래로 뒤집어 쓴다(따로 받은 그림이 없어서).
function KindIcon({ kind }: { kind: Kind }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0">
      <g transform={kind === "bad" ? "matrix(1 0 0 -1 0 24)" : undefined}>
        <path d="M7.6 11.75c1.45-.92 2.45-2.15 3.04-3.78l1.15-3.19c.27-.74 1.04-1.1 1.75-.79 1.15.51 1.77 1.74 1.53 3.04l-.48 2.55h4.03c1.5 0 2.61 1.38 2.3 2.84l-1.08 5.03c-.31 1.46-1.61 2.5-3.09 2.5h-5.04c-1.74 0-3.06-.41-4.11-1.1" />
        <rect x="3.1" y="10.4" width="4.5" height="9.5" rx="1.4" className="fill-coral" />
      </g>
    </svg>
  );
}

// 저장된 문장은 "영상에서 '~'라고 말해요" 꼴이다(05_decisions.md). 섹션 제목이 이미 "영상에서 …한 점"이라
// 화면에서는 앞의 "영상에서 "를 떼고 보여 준다. 저장된 문장은 바꾸지 않는다.
const shortSentence = (sentence: string) => sentence.replace(/^영상에서\s+/, "");

// 3분 넘는 영상은 장면 시각이 있다(보기에서 3분 이하는 항상 비어 있다)
const sceneLabel = (seconds: number | null) =>
  seconds === null ? "영상 보기" : `${Math.floor(seconds / 60)}분 ${seconds % 60}초 장면 보기`;

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString("ko-KR", { timeZone: "Asia/Seoul" });

// ── 기기마다 다른 것: 담아 두지 않고 화면을 열 때마다 읽는다 ──
// 미리 받기(prefetch)에는 들어가지 않아서, 실제로 화면을 열었을 때만 읽고 기록한다.

// 이 기기의 익명 번호 (쿠키)
const getAnonId = cache(async () => readAnonId((await cookies()).get(ANON_COOKIE)?.value));

// "리스트에 저장하기"·"정보가 틀렸어요" 처음 상태: 이 기기의 익명 번호로 서버가 비밀 키로 읽는다(공개 키로는 읽을 수 없다)
// 다른 사람의 신고 수는 읽지 않는다. 두 버튼이 각각 부르지만 한 번만 읽는다.
const getMyState = cache(async (productId: number) => {
  const anonId = await getAnonId();
  if (!anonId) return { buyActive: false, reported: false };
  const admin = createAdminClient();
  const [{ data: intent }, { data: report }] = await Promise.all([
    admin.from("buy_intents").select("active").eq("anon_id", anonId).eq("product_id", productId).maybeSingle(),
    admin.from("reports").select("anon_id").eq("anon_id", anonId).eq("product_id", productId).maybeSingle(),
  ]);
  return { buyActive: intent?.active ?? false, reported: report !== null };
});

// 저장 버튼 + 행동 기록 "제품 화면을 열었다"(화면을 보낸 뒤에 저장한다)
async function BuyArea({ productId, categoryId }: { productId: number; categoryId: number }) {
  // 실제로 화면을 열 때만 돈다. 미리 받기(prefetch)·미리 만들기에서는 돌지 않아 기록이 잘못 남지 않는다
  await connection();
  const anonId = await getAnonId();
  if (anonId) {
    after(async () => {
      const { error } = await createAdminClient()
        .from("events")
        .insert({ anon_id: anonId, kind: "product_open", product_id: productId, category_id: categoryId });
      if (error) console.error("행동 기록을 저장하지 못했어요:", error.message);
    });
  }
  const { buyActive } = await getMyState(productId);
  return <BuyButton productId={productId} initialActive={buyActive} />;
}

async function ReportArea({ productId }: { productId: number }) {
  const { reported } = await getMyState(productId);
  return <ReportButton productId={productId} initialReported={reported} />;
}

function NotFound() {
  return (
    <EmptyState
      title="찾을 수 없는 제품이에요"
      desc="정보가 틀렸다는 알림이 많아 숨겼거나, 없는 제품이에요."
      action={{ href: "/start", label: "첫 화면으로 가기" }}
    />
  );
}

// 제품 내용은 모두에게 같아서 서버에 담아 둔 것을 쓴다(lib/public-data.ts, 최대 10분 늦게 반영).
// 제품 목록 링크가 미리 받아 두므로 누르면 바로 보인다. 버튼 상태와 행동 기록만 열 때 따로 읽는다.
async function ProductDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) return <NotFound />;
  const productId = Number(id);

  // 공개 키로 읽는다: 공개용 보기 2개와 문장 표만 (AI 원래 답은 읽지 못한다)
  let data;
  try {
    data = await getProductDetail(productId);
  } catch (error) {
    return <LoadFailed what="제품을" error={error as Error} />;
  }

  const product = data.product;
  // ③ 없거나 숨긴 제품 (닫힌 종류이거나 영상 2개 미만이어도 여기에 온다)
  if (!product) return <NotFound />;

  // 문장마다 그 말을 한 영상 수. 2개 이상인 문장만 보여 준다(05_decisions.md 7번).
  const points = data.points
    .map((p) => ({ ...p, videoCount: p.product_point_videos[0]?.count ?? 0 }))
    .filter((p) => p.videoCount >= 2);
  const videos = data.videos;

  return (
    <>
      <header className={ui.card}>
        <h1 className={`${ui.title} leading-snug`}>{product.display_name}</h1>
        <p className="mt-3">
          <Count n={product.video_count} />
        </p>
      </header>
      <div className="mb-10" />

      {points.length === 0 ? (
        // ② 문장이 없음
        <p className={`${ui.card} mb-4 text-center text-zinc-500`}>
          영상들이 공통으로 말한 점은 아직 없어요.
        </p>
      ) : (
        // ① 문장이 있음
        (["good", "bad"] as const).map((kind) => {
          const list = points.filter((p) => p.kind === kind);
          if (list.length === 0) return null;
          return (
            <section key={kind} className={`${ui.card} mb-4`}>
              <h2 className="mb-4 flex items-center gap-2 text-[20px] font-bold">
                <KindIcon kind={kind} />
                {KIND_TITLE[kind]}
              </h2>
              <ul className="space-y-3">
                {list.map((p) => (
                  <li key={p.id} className="flex items-start justify-between gap-3 text-[16px] leading-relaxed">
                    <span>{shortSentence(p.sentence)}</span>
                    <span className={`${ui.badge} shrink-0 whitespace-nowrap`}>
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
        <h2 className="mb-4 text-[20px] font-bold">이 제품을 언급한 영상</h2>
        {/* 영상도 다른 덩어리처럼 카드로 묶는다(docs/07_design.md 8장 영상 카드). 카드 전체를 누를 수 있다. */}
        <ul className="space-y-4">
          {videos.map((v) => (
            <li key={v.video_id}>
              {/* 우리 서버(/go/video)에 기록을 남긴 뒤 유튜브로 간다. 새 창으로 연다.
                  <Link>는 미리 받아 오기 때문에 누르지 않아도 기록이 생길 수 있어 보통 링크를 쓴다. */}
              <a
                href={`/go/video?p=${product.product_id}&v=${encodeURIComponent(v.video_id)}`}
                target="_blank"
                rel="noopener noreferrer"
                className={`${ui.card} ${ui.cardHover} block active:scale-[0.99]`}
              >
                <span className="flex items-center gap-3">
                  {v.thumbnail_url && (
                    // 유튜브가 준 썸네일 주소를 그대로 쓴다(05_decisions.md 8번). 우리 서버에서 가공·저장하지 않는다.
                    <Image
                      src={v.thumbnail_url}
                      alt=""
                      width={96}
                      height={54}
                      unoptimized
                      className="h-[54px] w-[96px] shrink-0 rounded-xl object-cover"
                    />
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-1 text-[16px] font-semibold leading-snug">{v.title}</span>
                    <span className="mt-1 flex items-center justify-between gap-2">
                      <span className="min-w-0 truncate text-[13px] text-zinc-500">
                        {v.channel_title} · <span className="whitespace-nowrap">{formatDate(v.published_at)}</span>
                      </span>
                      {/* 새 창으로 여는 링크 아이콘 */}
                      <svg
                        width="18"
                        height="18"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                        className="shrink-0 text-line"
                      >
                        <path d="M7 17 17 7M8 7h9v9" />
                      </svg>
                    </span>
                    <span className="sr-only"> · {sceneLabel(v.start_seconds)}, 새 창에서 열려요</span>
                  </span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-10 space-y-4">
        {/* 우리 서버(/go/mall)에 기록을 남긴 뒤 다이소몰 검색 결과로 간다. 새 창으로 연다. */}
        <a
          href={`/go/mall?p=${product.product_id}`}
          target="_blank"
          rel="noopener noreferrer"
          className={ui.secondaryButton}
        >
          다이소몰에서 성분 보기 ↗
        </a>
        {/* 저장 상태를 읽는 동안은 같은 모양의 버튼을 누를 수 없게 보여 준다 */}
        <Suspense
          fallback={
            <button type="button" disabled className={ui.primaryButton}>
              리스트에 저장하기
            </button>
          }
        >
          <BuyArea productId={product.product_id} categoryId={product.category_id} />
        </Suspense>
      </section>

      <section className="mt-10">
        <Suspense
          fallback={
            <p className="py-3 text-center text-sm text-zinc-400 underline underline-offset-2">정보가 틀렸어요</p>
          }
        >
          <ReportArea productId={product.product_id} />
        </Suspense>
      </section>

      {/* 안내 상자: 화면 맨 아래, 테두리 없이 옅은 회색 바탕만 (docs/07_design.md 8장) */}
      <p className={`${ui.note} mt-6 rounded-2xl bg-zinc-100 px-5 py-4 leading-relaxed`}>
        언급 수는 영상 내용을 분석해 우리가 센 숫자예요. 유튜브가 제공한 숫자가 아니에요.
      </p>
    </>
  );
}

export default function ProductPage({ params }: PageProps<"/p/[id]">) {
  return (
    <main className={ui.page}>
      {/* 뒤로 가기는 직전 화면(보통 제품 목록), 첫 화면은 오른쪽 링크로 따로 간다 (docs/07_design.md 12장) */}
      <div className="mb-4 flex items-center justify-between">
        <HistoryBackButton fallback="/start" />
        <HomeLink className="-mr-3" />
      </div>
      <Suspense fallback={<p className="text-zinc-500">불러오는 중…</p>}>
        <ProductDetail params={params} />
      </Suspense>
    </main>
  );
}
