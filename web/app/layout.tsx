import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { Suspense } from "react";
import { NavTracker } from "./back-button";
import { Analytics } from "./analytics";

// 글꼴: Pretendard Variable (docs/07_design.md 5장). 앱 안의 파일을 쓴다(OFL 라이선스).
const pretendard = localFont({
  src: "../node_modules/pretendard/dist/web/variable/woff2/PretendardVariable.woff2",
  variable: "--font-pretendard",
  weight: "45 920",
  display: "swap",
});

const description = "여러 유튜브 영상이 함께 추천한 다이소 화장품을, 언급한 영상 수 순서로 모아 보여 줘요. 로그인 없이 바로 볼 수 있어요.";

// 링크를 공유할 때 보이는 제목·설명·미리보기 이미지(public/og.png, 1200x630)
export const metadata: Metadata = {
  metadataBase: new URL("https://huddling-mvp-neon.vercel.app"),
  title: "득템있소",
  description,
  openGraph: {
    title: "득템있소 · 유튜브 영상이 많이 고른 다이소 화장품",
    description,
    siteName: "득템있소",
    locale: "ko_KR",
    type: "website",
    images: [{ url: "/og.png", width: 1200, height: 630, alt: "득템있소: 영상이 많이 고른 다이소 화장품" }],
  },
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className={`${pretendard.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        {/* 뒤로 가기가 직전 화면으로 갈 수 있는지 알려고, 이 탭에서 앱 안을 옮겨 다녔는지 적어 둔다 */}
        <Suspense fallback={null}>
          <NavTracker />
        </Suspense>
        {children}
        {/* GA4·클라리티: 번호 설정값이 있을 때만 넣는다 (app/analytics.tsx, /privacy) */}
        <Analytics />
      </body>
    </html>
  );
}
