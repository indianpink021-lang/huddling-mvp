import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";

// 글꼴: Pretendard Variable (docs/07_design.md 5장). 앱 안의 파일을 쓴다(OFL 라이선스).
const pretendard = localFont({
  src: "../node_modules/pretendard/dist/web/variable/woff2/PretendardVariable.woff2",
  variable: "--font-pretendard",
  weight: "45 920",
  display: "swap",
});

export const metadata: Metadata = {
  title: "다이소 입소문템",
  description: "여러 유튜브 영상에서 공통으로 말한 다이소 제품을 언급 영상 수와 함께 보여 줘요.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className={`${pretendard.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
