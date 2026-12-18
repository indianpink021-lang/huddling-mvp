"use client"; // 오류 화면은 브라우저에서 그려야 한다 (Next.js 규칙)

// 화면을 그리다 예상하지 못한 문제가 생겼을 때 보이는 화면 (Next.js 기본 오류 화면 대신)
// 모양: 다른 빈 화면과 같은 카드 + 안내 + "다시 불러오기" 보조 버튼 + 첫 화면 링크 (docs/07_design.md 9장)
import Link from "next/link";
import { useEffect } from "react";
import { EmptyState, ui } from "./ui";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    // 오류 내용(영어)은 화면에 보이지 않고 브라우저 기록에만 남긴다
    console.error(error);
  }, [error]);

  return (
    <main className={ui.page}>
      <EmptyState title="화면을 보여 드리지 못했어요" desc="잠시 뒤 다시 불러와 주세요.">
        <button type="button" onClick={() => retry()} className={`${ui.secondaryButton} mt-6`}>
          다시 불러오기
        </button>
        <Link href="/start" className={`${ui.secondaryButton} mt-3`}>
          첫 화면으로 가기
        </Link>
      </EmptyState>
    </main>
  );
}
