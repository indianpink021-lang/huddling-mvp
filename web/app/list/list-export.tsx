"use client";
// 내 리스트 내보내기: "공유하기"와 "글로 복사" (2026-12-18, 2차 처음 본 사람 테스트의 운영자 의견)
// 매장에 가거나 다른 기기에서 살 때도 리스트를 볼 수 있게, 제품 이름 + 언급 수를 글로 내보낸다.
// - 공유하기: 휴대폰 공유 창(카톡·메모·문자 등). 공유 창이 없는 브라우저(대부분의 PC)에서는 버튼을 숨긴다.
// - 글로 복사: 어디서나 된다. 결과는 토스트로 알린다(성공 체크 동그라미 / 실패 엑스 동그라미).
// - 내보낼 때마다 행동 기록 'list_export' 를 남긴다(detail: share 또는 copy + 개수).
import { useEffect, useState } from "react";
import { useToast } from "../toast";
import { ui } from "../ui";
import { logListExport } from "./actions";

type Item = { name: string; videoCount: number };

function listText(items: Item[]) {
  const lines = items.map((it) => `□ ${it.name} (영상 ${it.videoCount}개)`);
  return [`득템있소 내 리스트 (${items.length}개)`, "", ...lines, "", window.location.origin].join("\n");
}

export function ListExport({ items }: { items: Item[] }) {
  const [toast, showToast] = useToast();
  // 공유 창이 있는지는 브라우저에서만 알 수 있어서, 화면이 뜬 뒤에 확인한다
  const [canShare, setCanShare] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 브라우저 기능 확인은 화면이 뜬 뒤에만 할 수 있다
    setCanShare(typeof navigator !== "undefined" && typeof navigator.share === "function");
  }, []);

  async function share() {
    try {
      await navigator.share({ title: "득템있소 내 리스트", text: listText(items) });
      void logListExport("share", items.length);
    } catch (e) {
      // 공유 창을 그냥 닫은 것은 실패가 아니다
      if (e instanceof DOMException && e.name === "AbortError") return;
      showToast("공유하지 못했어요. 글로 복사해 보세요", "error");
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(listText(items));
      showToast("리스트를 글로 복사했어요");
      void logListExport("copy", items.length);
    } catch {
      showToast("복사하지 못했어요. 잠시 뒤 다시 눌러 주세요", "error");
    }
  }

  return (
    <div className="mb-6 flex gap-3">
      {canShare && (
        <button type="button" onClick={share} className={`${ui.secondaryButton} gap-2`}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 3v12" />
            <path d="m7 8 5-5 5 5" />
            <path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" />
          </svg>
          공유하기
        </button>
      )}
      <button type="button" onClick={copy} className={`${ui.secondaryButton} gap-2`}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="9" y="9" width="12" height="12" rx="2" />
          <path d="M5 15V5a2 2 0 0 1 2-2h10" />
        </svg>
        글로 복사
      </button>
      {toast}
    </div>
  );
}
