// 없는 주소로 들어왔을 때 보이는 화면 (Next.js 기본 영어 404 대신)
// 모양: 다른 빈 화면과 같은 카드 + 안내 + 보조 버튼 (docs/07_design.md 9장)
import { BackButton, EmptyState, ui } from "./ui";

export default function NotFound() {
  return (
    <main className={ui.page}>
      <BackButton href="/start" label="첫 화면으로 돌아가기" />
      <EmptyState
        title="찾을 수 없는 화면이에요"
        desc="주소가 바뀌었거나 없는 화면이에요."
        action={{ href: "/start", label: "첫 화면으로 가기" }}
      />
    </main>
  );
}
