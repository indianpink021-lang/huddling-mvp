"use client";
// S11. "사 볼래요" 버튼 (05_decisions.md 10번). 화면 글자는 2026-12-15에 "리스트에 저장하기"로 바꿨다(동작·기록은 같다)
// 상태: ① 아직 안 누름(핵심 버튼) ② 누름(코랄 바탕 + ✓, "내 리스트 보기" 보조 버튼과 다이소몰 안내가 보임) ③ 저장 실패
// 결과는 아래 토스트로 알린다(docs/07_design.md 9장). 다이소몰 안내는 결정 10번에 따라 그대로 둔다.
import { useActionState } from "react";
import { setBuyIntent, type BuyState } from "./actions";
import { useToast } from "../../toast";
import Link from "next/link";
import { ui } from "../../ui";

export function BuyButton({ productId, initialActive }: { productId: number; initialActive: boolean }) {
  const [toast, showToast] = useToast();
  const [state, action, pending] = useActionState<BuyState>(
    async (prev) => {
      const next = await setBuyIntent(productId, prev);
      if (!next.error) showToast(next.active ? "✓ 리스트에 저장했어요" : "리스트에서 뺐어요");
      return next;
    },
    { active: initialActive, error: false },
  );

  return (
    <form action={action}>
      <button
        type="submit"
        disabled={pending}
        aria-pressed={state.active}
        className={state.active ? ui.selectedButton : ui.primaryButton}
      >
        {pending ? "저장 중…" : state.active ? "리스트에 저장됨 ✓ (다시 누르면 취소)" : "리스트에 저장하기"}
      </button>
      {state.error && <p className="mt-2 text-center text-sm text-red-600">잠시 뒤 다시 눌러 주세요.</p>}
      {/* 저장한 뒤 바로 내 리스트로 갈 수 있게 보조 버튼을 둔다 (2026-12-18 처음 본 사람 테스트, docs/07_design.md 12장) */}
      {state.active && (
        <Link href="/list" className={`${ui.secondaryButton} mt-3`}>
          내 리스트 보기
        </Link>
      )}
      {state.active && (
        <p className="mt-3 text-center text-sm text-zinc-600">
          다이소몰에서 성분을 확인하고 사 보세요.{" "}
          <a
            href={`/go/mall?p=${productId}`}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-ink underline underline-offset-2"
          >
            다이소몰에서 성분 보기 ↗
          </a>
        </p>
      )}
      {toast}
    </form>
  );
}
