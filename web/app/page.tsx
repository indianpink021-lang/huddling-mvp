// 랜딩: 처음 들어온 사람에게 서비스를 한눈에 보여 주고 "시작하기"로 종류 고르기(/start)에 보낸다
// 주소: / (2026-12-18. 종류 고르기는 /start로 옮김)
// 구성: 첫 화면(이름 · 누구를 위한 것인지 · 무슨 서비스인지 · 시작하기) → 핵심 기능 3개 → 시작하기 한 번 더
// - 기능 순서는 docs/06_slices.md 구매자 핵심 흐름(S7 종류 고르기 → S8·S9 제품 보기 → S11 리스트에 저장)
// - 로그인 없이 보이고, 이메일 같은 개인정보는 받지 않는다. DB를 읽지 않는 고정 화면이다.
// - 주색(brand·coral)은 버튼과 목업 속 선택·완료(저장됨 ✓)에만 쓴다(docs/07_design.md).
import type { Metadata } from "next";
import Link from "next/link";
import { LogoSymbol, LogoWordmark } from "./logo";
import { PhoneDemo } from "./phone-demo";
import { ui } from "./ui";
import taps from "../public/landing/taps.json";

export const metadata: Metadata = {
  title: "득템있소 · 유튜브 영상이 많이 고른 다이소 화장품",
};

const features = [
  {
    who: "영상 훑을 시간이 없는 분",
    title: "찾는 종류만 고르면 돼요",
    desc: [
      "수분크림, 선크림처럼 찾는 종류를 누르세요.",
      "유튜브 영상을 하나씩 훑지 않아도 돼요.",
    ],
    demo: {
      from: "/landing/1-start.png",
      to: "/landing/2-list.png",
      tap: taps.pick,
    },
  },
  {
    who: "뭘 살지 고민인 분",
    title: "영상이 많이 고른 순서로 봐요",
    desc: [
      "여러 영상에서 함께 나온 제품만 모았어요.",
      "영상에서 좋다고 한 점과 아쉽다고 한 점도 보여요.",
    ],
    demo: {
      from: "/landing/2-list.png",
      to: "/landing/3-product.png",
      tap: taps.product,
    },
  },
  {
    who: "다이소 가기 전에 챙기는 분",
    title: "마음에 들면 리스트에 저장해요",
    desc: [
      "저장한 제품은 내 리스트에 모여요.",
      "로그인 없이 이 기기에서 바로 쓸 수 있어요.",
    ],
    demo: {
      from: "/landing/4-save-before.png",
      to: "/landing/5-save-after.png",
      tap: taps.save,
      toast: "리스트에 저장했어요",
    },
  },
];

function StartButton() {
  return (
    <Link href="/start" className={`${ui.primaryButton} md:max-w-xs`}>
      시작하기
    </Link>
  );
}

export default function Landing() {
  return (
    <main className="mx-auto w-full max-w-5xl px-6 pb-16">
      {/* 첫 화면 */}
      <section className="grid items-center gap-10 py-10 md:grid-cols-2 md:py-20">
        <div>
          <h1 className="flex items-center gap-3">
            <LogoSymbol size={56} />
            <LogoWordmark height={36} />
            <span className="sr-only">득템있소</span>
          </h1>
          <p className="mt-10 text-[14px] font-semibold text-zinc-600">
            유튜브로 다이소 화장품을 고르는 분께
          </p>
          <p className="mt-2 max-w-xl text-[24px] font-extrabold leading-snug tracking-tight">
            여러 유튜브 영상이 함께 추천한 다이소 제품을, 언급한 영상 수 순서로
            모아 보여 줘요.
          </p>
          <div className="mt-10">
            <StartButton />
          </div>
        </div>
        {/* 들어오자마자 '제품 순위를 보여 주는 곳'이 보이게, 순위 목록 화면 한 장(움직이지 않음) */}
        <PhoneDemo from="/landing/2-list.png" short />
      </section>

      {/* 핵심 기능 3개: PC는 글 왼쪽 · 목업 오른쪽, 휴대폰은 위아래 */}
      {features.map((f, i) => (
        <section
          key={f.title}
          aria-labelledby={`feature-${i}`}
          className="grid items-center gap-10 py-10 md:grid-cols-2 md:py-20"
        >
          <div>
            <span className={ui.badge}>{f.who}</span>
            <h2
              id={`feature-${i}`}
              className="mt-4 text-[24px] font-extrabold tracking-tight"
            >
              {f.title}
            </h2>
            <p className="mt-2 text-[16px] leading-relaxed text-zinc-600">
              {f.desc[0]}
              <br />
              {f.desc[1]}
            </p>
          </div>
          <PhoneDemo {...f.demo} />
        </section>
      ))}

      {/* 맨 아래: 시작하기 한 번 더 */}
      <section aria-labelledby="cta" className="py-10 md:py-20">
        <h2 id="cta" className="text-[24px] font-extrabold tracking-tight">
          찾는 종류부터 골라 보세요
        </h2>
        <p className={`${ui.desc} mb-10`}>로그인 없이 바로 볼 수 있어요.</p>
        <StartButton />
      </section>
      {/* 맨 아래 작은 링크: 모으는 정보 안내 (/privacy) */}
      <footer className="mt-16 pb-4 text-center">
        <Link href="/privacy" className="text-[13px] text-zinc-500 underline underline-offset-2 hover:text-ink">
          모으는 정보 안내
        </Link>
      </footer>
    </main>
  );
}
