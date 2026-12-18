"use client";
// 결과 알림: 화면 아래 토스트 (docs/07_design.md 8·9장)
// 검정 바탕 · 흰 글자 · 높이 48px · 모서리 16px · 2.5초 뒤 사라진다. 화면을 옮기거나 덮지 않는다.
// 글 앞에 아이콘: 성공은 체크 동그라미, 실패는 엑스 동그라미. 아이콘도 흰색이다(완료·알림에 주색을 쓰지 않는다).
// 오른쪽에 링크 하나를 둘 수 있다(예: 목록에서 저장한 뒤 "내 리스트 보기"). 그때는 토스트 전체가 링크이고, 누를 시간을 주려고 4초 동안 보인다.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

const SHOW_MS = 2500;
const SHOW_WITH_ACTION_MS = 4000;

// before: 이동하기 전에 끝나야 하는 일(예: 아직 저장 중이면 저장이 끝난 뒤 내 리스트를 연다)
type ToastAction = { href: string; label: string; before?: () => Promise<unknown> };
export type ToastKind = "success" | "error";

// 성공: 체크 동그라미
export function CircleCheckIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0">
      <circle cx="12" cy="12" r="10" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  );
}

// 실패: 엑스 동그라미
export function CircleXIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0">
      <circle cx="12" cy="12" r="10" />
      <path d="m15 9-6 6" />
      <path d="m9 9 6 6" />
    </svg>
  );
}

const toastClass =
  "mx-auto flex h-12 max-w-xl items-center justify-between gap-3 rounded-2xl bg-ink px-5 text-[15px] font-semibold text-on-brand shadow-lg";

// 아이콘 + 글. 화면 읽기 프로그램에는 아이콘 대신 "실패"를 글로 알린다
function ToastBody({ kind, text }: { kind: ToastKind; text: string }) {
  return (
    <span className="flex min-w-0 items-center gap-2">
      {kind === "error" ? <CircleXIcon /> : <CircleCheckIcon />}
      {kind === "error" && <span className="sr-only">실패: </span>}
      <span>{text}</span>
    </span>
  );
}

export function useToast() {
  const router = useRouter();
  // 링크를 눌렀는데 먼저 끝나야 하는 일이 남아 있으면 "여는 중…"을 보여 준다(눌린 게 보이게)
  const [opening, setOpening] = useState(false);
  const [message, setMessage] = useState<{ text: string; id: number; kind: ToastKind; action?: ToastAction } | null>(
    null,
  );

  useEffect(() => {
    if (!message || opening) return; // 여는 중에는 사라지지 않는다
    const timer = setTimeout(() => setMessage(null), message.action ? SHOW_WITH_ACTION_MS : SHOW_MS);
    return () => clearTimeout(timer);
  }, [message, opening]);

  const show = useCallback(
    (text: string, kind: ToastKind = "success", action?: ToastAction) => {
      setOpening(false);
      setMessage({ text, id: Date.now(), kind, action });
    },
    [],
  );

  // 화면 읽기 프로그램이 새 알림을 읽도록, 알림 자리(role="status")는 늘 두고 안의 글만 바꾼다
  const toast = (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-6 z-50 px-6">
      {message && (
        // 링크가 있는 토스트는 전체를 누를 수 있다(2차 테스트: "내 리스트 보기 버튼이 반응하지 않음" — 밑줄 글자만 눌렸다).
        // 알림 자리는 아래 화면을 막지 않으려고 누를 수 없게 해 두었으니, 이 토스트만 누를 수 있게 연다.
        message.action ? (
          <Link
            key={message.id}
            href={message.action.href}
            onClick={(e) => {
              const { before, href } = message.action!;
              if (!before) return;
              e.preventDefault();
              setOpening(true);
              before().finally(() => router.push(href));
            }}
            className={`${toastClass} pointer-events-auto transition active:scale-[0.99]`}
          >
            <ToastBody kind={message.kind} text={message.text} />
            <span className="shrink-0 underline underline-offset-2">{opening ? "여는 중…" : message.action.label}</span>
          </Link>
        ) : (
          <div key={message.id} className={toastClass}>
            <ToastBody kind={message.kind} text={message.text} />
          </div>
        )
      )}
    </div>
  );

  return [toast, show] as const;
}
