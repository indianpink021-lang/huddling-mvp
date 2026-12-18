"use client";
// 직전 화면으로 가는 뒤로 가기 (2026-12-18 처음 본 사람 테스트: "뒤로가면 메인으로 가버린다")
// - 이 탭에서 우리 앱 안을 옮겨 다닌 적이 있으면 브라우저 뒤로 가기와 똑같이 직전 화면으로 간다.
// - 공유 링크로 바로 들어와 직전 화면이 우리 앱이 아니면 fallback(예: 종류 고르기)으로 간다.
// - 자바스크립트가 없어도 fallback 링크로 동작한다.
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { BackIcon, backButtonClass } from "./ui";

const KEY = "moved-in-app";

// 레이아웃에 한 번 둔다: 이 탭에서 주소가 한 번이라도 바뀌면 '앱 안에서 옮겨 다님'으로 적어 둔다
export function NavTracker() {
  const pathname = usePathname();
  useEffect(() => {
    const first = sessionStorage.getItem("first-path");
    if (!first) sessionStorage.setItem("first-path", pathname);
    else if (first !== pathname) sessionStorage.setItem(KEY, "1");
  }, [pathname]);
  return null;
}

export function HistoryBackButton({ fallback, label = "이전 화면으로 돌아가기" }: { fallback: string; label?: string }) {
  const router = useRouter();
  return (
    <Link
      href={fallback}
      aria-label={label}
      title={label}
      className={backButtonClass}
      onClick={(e) => {
        if (sessionStorage.getItem(KEY) === "1" && window.history.length > 1) {
          e.preventDefault();
          router.back();
        }
      }}
    >
      <BackIcon />
    </Link>
  );
}
