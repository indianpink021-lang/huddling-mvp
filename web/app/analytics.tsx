// 외부 분석 도구: GA4(방문 수·들어온 경로)와 Microsoft Clarity(화면 녹화·히트맵)
// 2026-12-19에 05_decisions.md 12번을 고쳐 넣었다. 우리 행동 기록 7가지(events 표)는 그대로 둔다.
// - 번호는 설정값으로 받는다: NEXT_PUBLIC_GA_ID(G-로 시작), NEXT_PUBLIC_CLARITY_ID.
//   설정값이 없으면 아무것도 넣지 않는다(개발 화면에서는 보내지 않는다).
// - GA4의 광고 기능(구글 신호, 광고 개인 맞춤)은 끈다. 화면 이동은 GA4가 브라우저 주소 변화로 알아서 센다.
// - 무엇을 어디로 보내는지는 /privacy 안내 화면에 적어 두었다.
import Script from "next/script";

const GA_ID = process.env.NEXT_PUBLIC_GA_ID;
const CLARITY_ID = process.env.NEXT_PUBLIC_CLARITY_ID;
const SAFE_ID = /^[A-Za-z0-9-]+$/; // 스크립트 안에 그대로 넣으므로 글자·숫자·- 만 허용

export function Analytics() {
  const ga = GA_ID && SAFE_ID.test(GA_ID) ? GA_ID : null;
  const clarity = CLARITY_ID && SAFE_ID.test(CLARITY_ID) ? CLARITY_ID : null;
  return (
    <>
      {ga && (
        <>
          <Script src={`https://www.googletagmanager.com/gtag/js?id=${ga}`} strategy="afterInteractive" />
          <Script id="ga4" strategy="afterInteractive">
            {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${ga}',{allow_google_signals:false,allow_ad_personalization_signals:false});`}
          </Script>
        </>
      )}
      {clarity && (
        // id를 "clarity"로 지으면 안 된다: 브라우저가 window.clarity를 이 조각으로 채워서 클라리티가 시작하지 못한다
        <Script id="clarity-init" strategy="afterInteractive">
          {`(function(c,l,a,r,i,t,y){c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);})(window,document,"clarity","script","${clarity}");`}
        </Script>
      )}
    </>
  );
}
