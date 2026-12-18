// 모으는 정보 안내 (2026-12-19, GA4·클라리티를 넣으며 05_decisions.md 12번 고침)
// 주소: /privacy. 랜딩과 첫 화면 맨 아래 작은 링크로 들어온다.
// 무엇을 모으고, 어디로 보내고, 무엇은 받지 않는지 쉬운 말로 적는다. 바뀌면 이 화면과 결정 문서를 함께 고친다.
import { HistoryBackButton } from "../back-button";
import { HomeLink, ui } from "../ui";

const sections: { title: string; items: string[] }[] = [
  {
    title: "받지 않는 정보",
    items: ["이름, 연락처, 나이, 피부 정보는 받지 않아요.", "로그인이 없어서 계정도 만들지 않아요."],
  },
  {
    title: "득템있소가 직접 모으는 것",
    items: [
      "익명 번호: 같은 기기인지 알아보려고 기기(쿠키)에 저장하는 이름 없는 번호예요. 1년 동안 남아요.",
      "누른 기록: 종류·제품 화면을 연 것, 영상·다이소몰 링크를 누른 것, 리스트에 저장·공유한 것, \"정보가 틀렸어요\"를 누른 것을 익명 번호와 시각과 함께 남겨요.",
      "내 리스트에 저장한 제품과 \"정보가 틀렸어요\"를 누른 제품도 익명 번호와 함께 저장해요.",
    ],
  },
  {
    title: "Google Analytics (구글)",
    items: [
      "몇 명이 어느 화면을 봤는지, 어디서 들어왔는지(예: 인스타그램, 카카오톡) 보려고 써요.",
      "보는 화면 주소, 기기·브라우저 종류, 대략적인 지역이 구글로 가요. 구글이 쿠키를 남겨요.",
      "광고 기능(구글 신호, 광고 개인 맞춤)은 꺼 두었어요.",
    ],
  },
  {
    title: "Microsoft Clarity (마이크로소프트)",
    items: [
      "처음 온 사람이 어디서 망설이는지 보려고, 화면을 누르고 내리는 모습을 녹화해서 봐요.",
      "누른 곳, 화면을 내린 정도, 기기 종류가 마이크로소프트로 가요. 마이크로소프트가 쿠키를 남겨요.",
    ],
  },
  {
    title: "원하지 않으면",
    items: [
      "브라우저 설정에서 쿠키를 지우거나 막으면 돼요. 이때 내 리스트도 함께 사라져요.",
      "광고·추적 차단 기능을 켜면 구글·마이크로소프트로 가는 기록이 막혀요. 득템있소는 그대로 쓸 수 있어요.",
    ],
  },
];

export default function PrivacyPage() {
  return (
    <main className={ui.page}>
      <div className="mb-4 flex items-center justify-between">
        <HistoryBackButton fallback="/start" />
        <HomeLink className="-mr-3" />
      </div>
      <h1 className={ui.title}>모으는 정보 안내</h1>
      <p className={`${ui.desc} mb-8`}>득템있소를 쓰면 무엇이 남고 어디로 가는지 알려 드려요.</p>
      <div className="space-y-4">
        {sections.map((s) => (
          <section key={s.title} className={ui.card}>
            <h2 className="mb-3 text-[18px] font-bold">{s.title}</h2>
            <ul className="list-disc space-y-2 pl-5 text-[15px] leading-relaxed text-zinc-700">
              {s.items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      <p className={`${ui.note} mt-6`}>2026년 12월 19일에 고쳤어요.</p>
    </main>
  );
}
