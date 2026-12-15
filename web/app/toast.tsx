"use client";
// 결과 알림: 화면 아래 토스트 (docs/07_design.md 8·9장)
// 검정 바탕 · 흰 글자 · 높이 48px · 모서리 16px · 2.5초 뒤 사라진다. 화면을 옮기거나 덮지 않는다.
import { useCallback, useEffect, useState } from "react";

const SHOW_MS = 2500;

export function useToast() {
  const [message, setMessage] = useState<{ text: string; id: number } | null>(null);

  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(null), SHOW_MS);
    return () => clearTimeout(timer);
  }, [message]);

  const show = useCallback((text: string) => setMessage({ text, id: Date.now() }), []);

  // 화면 읽기 프로그램이 새 알림을 읽도록, 알림 자리(role="status")는 늘 두고 안의 글만 바꾼다
  const toast = (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-6 z-50 px-6">
      {message && (
        <div
          key={message.id}
          className="mx-auto flex h-12 max-w-xl items-center rounded-2xl bg-ink px-5 text-[15px] font-semibold text-on-brand shadow-lg"
        >
          {message.text}
        </div>
      )}
    </div>
  );

  return [toast, show] as const;
}
