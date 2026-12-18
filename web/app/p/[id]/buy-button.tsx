"use client";
// S11. "사 볼래요" 버튼 (05_decisions.md 10번). 화면 글자는 2026-12-15에 "리스트에 저장하기"로 바꿨다(동작·기록은 같다)
// 상태: ① 아직 안 누름(핵심 버튼) ② 누름(코랄 바탕 + ✓, "내 리스트 보기" 보조 버튼이 보임) ③ 저장 실패(엑스 동그라미 토스트)
// 결과는 아래 토스트로 알린다(docs/07_design.md 9장). 저장 뒤 다이소몰 안내 문장은 바로 위 "다이소몰에서 성분 보기" 버튼과 겹쳐서 2026-12-18에 뺐다(결정 10번 고침).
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
      // 성공·실패 모두 아래 토스트로 알린다(실패는 엑스 동그라미, docs/07_design.md 8장)
      if (next.error) showToast("잠시 뒤 다시 눌러 주세요", "error");
      else showToast(next.active ? "리스트에 저장했어요" : "리스트에서 뺐어요");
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
      {/* 저장한 뒤 바로 내 리스트로 갈 수 있게 보조 버튼을 둔다 (2026-12-18 처음 본 사람 테스트, docs/07_design.md 12장) */}
      {state.active && (
        <Link href="/list" className={`${ui.secondaryButton} mt-3`}>
          내 리스트 보기
        </Link>
      )}
      {toast}
    </form>
  );
}
