"use client";
// 제품 목록 카드의 저장 아이콘 (2026-12-18 처음 본 사람 테스트: "상품 리스트 화면에서 바로 선택할 수 있는 줄 알았다")
// - 누르면 제품 화면에 들어가지 않고 바로 내 리스트에 저장한다. 다시 누르면 뺀다.
// - 저장은 제품 화면의 "리스트에 저장하기"와 같은 것(buy_intents)이고, 행동 기록에는 "목록에서"를 남긴다(detail "on:list").
// - 상태: ① 안 저장(빈 북마크) ② 저장됨(코랄로 채운 북마크) ③ 저장 실패. 결과와 실패 모두 아래 토스트로 알린다.
import { useActionState } from "react";
import { setBuyIntent, type BuyState } from "../../p/[id]/actions";
import { useToast } from "../../toast";

export function SaveIconButton({
  productId,
  productName,
  initialActive,
}: {
  productId: number;
  productName: string;
  initialActive: boolean;
}) {
  const [toast, showToast] = useToast();
  const [state, action, pending] = useActionState<BuyState>(
    async (prev) => {
      const next = await setBuyIntent(productId, prev, "list");
      // 실패도 토스트로 알린다(아이콘 옆에 글자를 둘 자리가 없어서)
      // 저장했을 때만 토스트 오른쪽에 "내 리스트 보기"를 둔다(제품 화면의 보조 버튼과 같은 역할)
      if (next.error) showToast("잠시 뒤 다시 눌러 주세요", "error");
      else if (next.active) showToast("리스트에 저장했어요", "success", { href: "/list", label: "내 리스트 보기" });
      else showToast("리스트에서 뺐어요");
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
        aria-label={state.active ? `${productName} 리스트에서 빼기` : `${productName} 리스트에 저장하기`}
        title={state.active ? "리스트에서 빼기" : "리스트에 저장하기"}
        className="flex size-11 items-center justify-center rounded-full text-ink transition hover:bg-zinc-100 active:bg-zinc-200 disabled:opacity-60"
      >
        {/* 북마크: 안 저장은 선만, 저장됨은 코랄로 채운다(선택된 것 = 코랄, docs/07_design.md) */}
        <svg width="24" height="24" viewBox="0 0 24 24" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={state.active ? "fill-coral stroke-ink" : "fill-none stroke-ink"}>
          <path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z" />
        </svg>
      </button>
      {toast}
    </form>
  );
}
