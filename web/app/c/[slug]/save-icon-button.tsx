"use client";
// 제품 목록 카드의 저장 아이콘 (2026-12-18 처음 본 사람 테스트: "상품 리스트 화면에서 바로 선택할 수 있는 줄 알았다")
// - 누르면 제품 화면에 들어가지 않고 바로 내 리스트에 저장한다. 다시 누르면 뺀다.
// - 저장은 제품 화면의 "리스트에 저장하기"와 같은 것(buy_intents)이고, 행동 기록에는 "목록에서"를 남긴다(detail "on:list").
// - 상태: ① 안 저장(빈 북마크) ② 저장됨(코랄로 채운 북마크) ③ 저장 실패(원래대로 되돌리고 엑스 동그라미 토스트)
// - 2차 테스트("반응속도가 느려서 성공했는지 알기 어려움"): 서버 답(2~3초)을 기다리지 않고
//   누르자마자 아이콘과 토스트를 바꾼다. 서버가 실패를 알려 오면 그때 되돌린다.
// - 저장 상태를 아직 읽는 중이면(loading) 빈 북마크로 보이고 누를 수 없다(잘못 뒤집지 않게).
import { useRef, useState, useTransition } from "react";
import { setBuyIntent } from "../../p/[id]/actions";
import { useToast } from "../../toast";

export function SaveIconButton({
  productId,
  productName,
  initialActive,
  loading = false,
}: {
  productId: number;
  productName: string;
  initialActive: boolean;
  loading?: boolean;
}) {
  const [toast, showToast] = useToast();
  const [active, setActive] = useState(initialActive);
  const [, startTransition] = useTransition();
  // 마지막으로 보낸 저장 요청. 토스트의 "내 리스트 보기"는 이게 끝난 뒤에 연다(안 그러면 방금 저장한 게 빠져 보인다)
  const lastSave = useRef<Promise<unknown>>(Promise.resolve());

  function toggle() {
    const next = !active;
    setActive(next);
    // 저장했을 때만 토스트에 "내 리스트 보기"를 둔다(제품 화면의 보조 버튼과 같은 역할)
    // 서버는 "지금 상태(prev)의 반대"로 저장한다. 빠르게 여러 번 눌러도 요청은 차례로 처리된다.
    // 인터넷이 끊겨 요청 자체가 실패해도 실패로 다룬다
    const save = setBuyIntent(productId, { active: !next, error: false }, "list").catch(() => ({
      active: !next,
      error: true,
    }));
    lastSave.current = save;
    if (next)
      showToast("리스트에 저장했어요", "success", {
        href: "/list",
        label: "내 리스트 보기",
        before: () => lastSave.current,
      });
    else showToast("리스트에서 뺐어요");
    startTransition(async () => {
      const result = await save;
      if (result.error) {
        setActive(!next);
        showToast("잠시 뒤 다시 눌러 주세요", "error");
      }
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={toggle}
        disabled={loading}
        aria-pressed={active}
        aria-label={active ? `${productName} 리스트에서 빼기` : `${productName} 리스트에 저장하기`}
        title={active ? "리스트에서 빼기" : "리스트에 저장하기"}
        className="flex size-11 items-center justify-center rounded-full text-ink transition hover:bg-zinc-100 active:bg-zinc-200"
      >
        {/* 북마크: 안 저장은 선만, 저장됨은 코랄로 채운다(선택된 것 = 코랄, docs/07_design.md) */}
        <svg width="24" height="24" viewBox="0 0 24 24" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={active ? "fill-coral stroke-ink" : "fill-none stroke-ink"}>
          <path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z" />
        </svg>
      </button>
      {toast}
    </>
  );
}
