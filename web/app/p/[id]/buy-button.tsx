"use client";
// S11. "사 볼래요" 버튼 (05_decisions.md 10번)
// 상태: ① 아직 안 누름 ② 누름(버튼 모양이 바뀜, 다이소몰 안내가 보임) ③ 저장 실패
import { useActionState } from "react";
import { setBuyIntent, type BuyState } from "./actions";

export function BuyButton({ productId, initialActive }: { productId: number; initialActive: boolean }) {
  const [state, action, pending] = useActionState<BuyState>(setBuyIntent.bind(null, productId), {
    active: initialActive,
    error: false,
  });

  return (
    <form action={action}>
      <button
        type="submit"
        disabled={pending}
        aria-pressed={state.active}
        className={
          state.active
            ? "w-full rounded-lg border border-zinc-900 bg-zinc-900 px-4 py-3 font-medium text-white disabled:opacity-60"
            : "w-full rounded-lg border border-zinc-300 px-4 py-3 font-medium hover:bg-zinc-50 disabled:opacity-60"
        }
      >
        {pending ? "저장 중…" : state.active ? "사 볼래요 ✓ (다시 누르면 취소)" : "사 볼래요"}
      </button>
      {state.error && <p className="mt-2 text-sm text-red-600">잠시 뒤 다시 눌러 주세요.</p>}
      {state.active && (
        <p className="mt-2 text-sm">
          다이소몰에서 성분을 확인하고 사 보세요.{" "}
          <a
            href={`/go/mall?p=${productId}`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-blue-600 hover:underline"
          >
            다이소몰에서 성분 보기 ↗
          </a>
        </p>
      )}
    </form>
  );
}
