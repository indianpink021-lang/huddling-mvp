"use client";
// 결과 알림: 화면 아래 토스트 (docs/07_design.md 8·9장)
// 검정 바탕 · 흰 글자 · 높이 48px · 모서리 16px · 2.5초 뒤 사라진다. 화면을 옮기거나 덮지 않는다.
// 오른쪽에 링크 하나를 둘 수 있다(예: 목록에서 저장한 뒤 "내 리스트 보기"). 링크가 있으면 누를 시간을 주려고 4초 동안 보인다.
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

const SHOW_MS = 2500;
const SHOW_WITH_ACTION_MS = 4000;

type ToastAction = { href: string; label: string };

export function useToast() {
  const [message, setMessage] = useState<{ text: string; id: number; action?: ToastAction } | null>(null);

  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(null), message.action ? SHOW_WITH_ACTION_MS : SHOW_MS);
    return () => clearTimeout(timer);
  }, [message]);

  const show = useCallback(
    (text: string, action?: ToastAction) => setMessage({ text, id: Date.now(), action }),
    [],
  );

  // 화면 읽기 프로그램이 새 알림을 읽도록, 알림 자리(role="status")는 늘 두고 안의 글만 바꾼다
  const toast = (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-6 z-50 px-6">
      {message && (
        <div
          key={message.id}
          className="mx-auto flex h-12 max-w-xl items-center justify-between gap-3 rounded-2xl bg-ink px-5 text-[15px] font-semibold text-on-brand shadow-lg"
        >
          <span>{message.text}</span>
          {message.action && (
            // 알림 자리는 아래 화면을 막지 않으려고 누를 수 없게 해 두었으니, 링크만 누를 수 있게 연다
            <Link
              href={message.action.href}
              className="pointer-events-auto -mr-2 shrink-0 rounded-lg px-2 py-2 underline underline-offset-2 hover:bg-white/10"
            >
              {message.action.label}
            </Link>
          )}
        </div>
      )}
    </div>
  );

  return [toast, show] as const;
}
