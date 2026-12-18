"use client";
// S12. "정보가 틀렸어요" 버튼 (05_decisions.md 11번). 이유는 묻지 않는다.
// 상태: ① 아직 안 누름(작은 밑줄 글자) ② 이미 누름(회색 글자, 다시 누를 수 없음) ③ 저장 실패(엑스 동그라미 토스트)
// 예외: 보조 버튼은 테두리가 규칙이지만, 이 버튼은 실수 신고를 줄이려고 작은 글자로 둔다(docs/07_design.md 8장).
// 결과는 아래 토스트 "알려 주셔서 고마워요"로 알린다(docs/07_design.md 9장).
import { useActionState } from "react";
import { reportProduct, type ReportState } from "./actions";
import { useToast } from "../../toast";

export function ReportButton({ productId, initialReported }: { productId: number; initialReported: boolean }) {
  const [toast, showToast] = useToast();
  const [state, action, pending] = useActionState<ReportState>(
    async (prev) => {
      const next = await reportProduct(productId, prev);
      // 성공·실패 모두 아래 토스트로 알린다(실패는 엑스 동그라미, docs/07_design.md 8장)
      if (next.error) showToast("잠시 뒤 다시 눌러 주세요", "error");
      else if (next.reported) showToast("알려 주셔서 고마워요");
      return next;
    },
    { reported: initialReported, error: false },
  );

  return (
    <form action={action} className="text-center">
      {state.reported ? (
        <p className="py-3 text-sm text-zinc-500">정보가 틀렸다고 알려 주셨어요</p>
      ) : (
        <button
          type="submit"
          disabled={pending}
          className="px-2 py-3 text-sm text-zinc-500 underline underline-offset-2 hover:text-ink disabled:opacity-60"
        >
          {pending ? "보내는 중…" : "정보가 틀렸어요"}
        </button>
      )}
      {toast}
    </form>
  );
}
