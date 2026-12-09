// 첫 화면 (임시)
// 이전 주제(판매처 후기 거르기)의 제품 목록을 지우고 남겨 둔 자리다.
// S1에서 "찾아 둔 영상 N개"를 보여 주는 임시 화면으로, S7에서 진짜 첫 화면으로 바꾼다. (docs/slices.md)
export default function Home() {
  return (
    <main className="mx-auto w-full max-w-xl p-6">
      <h1 className="mb-4 text-xl font-bold">다이소 입소문템</h1>
      <p className="text-zinc-500">준비 중이에요</p>
    </main>
  );
}
