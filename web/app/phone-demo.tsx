"use client";
// 랜딩의 아이폰 목업 (docs/07_design.md 9장 "랜딩")
// - 아이폰 테두리 안에 실제 화면 캡처를 작게 넣고, 아래 1/3은 잘라 위 2/3만 보인다.
// - 누르기 → 화면 바뀜 → 결과(토스트)를 5초마다 되풀이한다. 화면에 보일 때만 움직인다.
// - 그림이라 화면 읽기 프로그램이 읽지 않게 통째로 숨긴다(aria-hidden).
// 캡처: public/landing/*.png (2026-12-18, 배포된 앱을 375px 폭으로 찍음)
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import styles from "./phone-demo.module.css";
import { CircleCheckIcon } from "./toast";

const SCREEN_W = 375; // 캡처한 화면 폭
const SCREEN_H = 541; // 812px 화면의 위 2/3
const STATUS_H = 44; // 맨 위 상태 표시줄 자리(다이내믹 아일랜드가 화면을 가리지 않게). 그만큼 캡처 아래가 더 잘린다
const SHOWN_W = 280; // 목업 안에 보이는 화면 폭
const SCALE = SHOWN_W / SCREEN_W; // 보이는 화면 높이 404px = 541 × SCALE

export function PhoneDemo({
  from,
  to,
  tap,
  toast,
  short = false,
}: {
  from: string;
  to?: string; // 없으면 움직이지 않는 화면 한 장 (첫 화면 목업)
  tap?: { x: number; y: number }; // 누르는 곳(화면 폭·높이에 대한 %)
  toast?: string;
  short?: boolean; // 휴대폰 폭에서 화면을 더 짧게 자른다(첫 화면에서 버튼 아래 작게). PC는 같은 높이
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [play, setPlay] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => setPlay(entry.isIntersecting),
      { threshold: 0.4 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      aria-hidden="true"
      className={`mx-auto w-[300px] ${play ? styles.play : ""}`}
    >
      {/* 아이폰 테두리: 위쪽만 둥글고, 아래는 잘린다 */}
      <div className="rounded-t-[48px] bg-ink px-[10px] pt-[10px]">
        <div
          className={`relative overflow-hidden rounded-t-[38px] bg-paper ${short ? "h-[240px] md:h-[404px]" : "h-[404px]"}`}
          style={{ width: SHOWN_W }}
        >
          <div
            className="absolute left-0 top-0 origin-top-left"
            style={{
              width: SCREEN_W,
              height: SCREEN_H,
              transform: `scale(${SCALE})`,
            }}
          >
            <Image
              src={from}
              alt=""
              width={SCREEN_W}
              height={SCREEN_H}
              className="absolute left-0"
              style={{ top: STATUS_H }}
            />
            {to && (
              <Image
                src={to}
                alt=""
                width={SCREEN_W}
                height={SCREEN_H}
                className={`absolute left-0 ${styles.next}`}
                style={{ top: STATUS_H }}
              />
            )}
            {/* 누르는 손가락 자리: 반투명 동그라미 */}
            {tap && (
              <span
                className={`absolute size-14 rounded-full border-2 border-paper bg-ink/25 ${styles.tap}`}
                style={{
                  left: `${tap.x}%`,
                  top: STATUS_H + (tap.y / 100) * SCREEN_H,
                  transform: "translate(-50%, -50%)",
                }}
              />
            )}
            {toast && (
              <div className={`absolute inset-x-6 bottom-6 ${styles.toast}`}>
                <div className="flex h-12 items-center gap-2 rounded-2xl bg-ink px-5 text-[15px] font-semibold text-on-brand shadow-lg">
                  <CircleCheckIcon />
                  {toast}
                </div>
              </div>
            )}
          </div>
          {/* 다이내믹 아일랜드 */}
          <span className="absolute left-1/2 top-2.5 h-[22px] w-[84px] -translate-x-1/2 rounded-full bg-ink" />
        </div>
      </div>
    </div>
  );
}
