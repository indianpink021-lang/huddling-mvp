"use client";
// S11. "사 볼래요" 버튼 (05_decisions.md 10번)
// 상태: ① 아직 안 누름(핵심 버튼) ② 누름(코랄 바탕 + ✓, 다이소몰 안내가 보임) ③ 저장 실패
// 결과는 아래 토스트로 알린다(docs/07_design.md 9장). 다이소몰 안내는 결정 10번에 따라 그대로 둔다.
import { useActionState } from "react";
import { setBuyIntent, type BuyState } from "./actions";
import { useToast } from "../../toast";
import { ui } from "../../ui";

export function BuyButton({ productId, initialActive }: { productId: number; initialActive: boolean }) {
  const [toast, showToast] = useToast();
  const [state, action, pending] = useActionState<BuyState>(
    async (prev) => {
      const next = await setBuyIntent(productId, prev);
      if (!next.error) showToast(next.active ? "✓ 사 볼래요를 눌렀어요" : "사 볼래요를 취소했어요");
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
        {pending ? "저장 중…" : state.active ? "사 볼래요 ✓ (다시 누르면 취소)" : "사 볼래요"}
      </button>
      {state.error && <p className="mt-2 text-center text-sm text-red-600">잠시 뒤 다시 눌러 주세요.</p>}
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
