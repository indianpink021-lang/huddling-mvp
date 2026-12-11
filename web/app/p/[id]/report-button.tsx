"use client";
// S12. "정보가 틀렸어요" 버튼 (05_decisions.md 11번). 이유는 묻지 않는다.
// 상태: ① 아직 안 누름 ② 이미 누름("알려 주셔서 고마워요", 다시 누를 수 없음)
import { useActionState } from "react";
import { reportProduct, type ReportState } from "./actions";

export function ReportButton({ productId, initialReported }: { productId: number; initialReported: boolean }) {
  const [state, action, pending] = useActionState<ReportState>(reportProduct.bind(null, productId), {
    reported: initialReported,
    error: false,
  });

  if (state.reported) {
    return <p className="text-center text-sm text-zinc-500">알려 주셔서 고마워요.</p>;
  }
  return (
    <form action={action} className="text-center">
      <button
        type="submit"
        disabled={pending}
        className="text-sm text-zinc-500 underline hover:text-zinc-800 disabled:opacity-60"
      >
        {pending ? "보내는 중…" : "정보가 틀렸어요"}
      </button>
      {state.error && <p className="mt-1 text-sm text-red-600">잠시 뒤 다시 눌러 주세요.</p>}
    </form>
  );
}
