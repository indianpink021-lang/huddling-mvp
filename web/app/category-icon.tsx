// 첫 화면 종류 카드에 넣는 작은 아이콘 (docs/07_design.md, 05_decisions.md 8번 "나중에 할 것")
// 제품 사진이 아니라 종류를 알려 주는 그림이다. 2026-12-15 새 아이콘(category-icons-v2)으로 바꿨다.
// - 선은 글자색(currentColor)으로 그린다. 24 칸 그림을 36px로 키워 보여 준다.
// - 아이콘마다 한 곳(물방울·해·작은 거품·작은 반짝이)만 색으로 채운다. 채우는 색은 쓰는 곳에서 accent로 정한다.
//   원본 파일의 채움색 #FE7E8E는 토큰 밖이라 쓰지 않고, 기본값은 주색 토큰(coral)이다.

const common = {
  width: 36,
  height: 36,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.35,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

// accent: 채우는 곳의 색 (Tailwind fill-* 클래스). 예: 코랄 동그라미 위에서는 "fill-paper"
export function CategoryIcon({ slug, accent = "fill-coral" }: { slug: string; accent?: string }) {
  const accentClass = `transition ${accent}`;
  switch (slug) {
    case "moisture-cream": // 크림 통 + 물방울
      return (
        <svg {...common}>
          <path
            d="M12 2.8C10.8 4.1 9.7 5.6 9.7 6.7a2.3 2.3 0 0 0 4.6 0c0-1.1-1.1-2.6-2.3-3.9Z"
            transform="translate(0 -1.45)"
            className={accentClass}
          />
          <rect x="5.1" y="9.55" width="13.8" height="3.8" rx="1.8" />
          <rect x="3.6" y="13.35" width="16.8" height="8" rx="3.2" />
        </svg>
      );
    case "sunscreen": // 해
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="4.2" className={accentClass} />
          <path d="M12 2.3V4.6M12 19.4V21.7M2.3 12H4.6M19.4 12H21.7M5.1 5.1L6.75 6.75M17.25 17.25L18.9 18.9M5.1 18.9L6.75 17.25M17.25 6.75L18.9 5.1" />
        </svg>
      );
    case "cleansing-foam": // 거품
      return (
        <svg {...common}>
          <circle cx="7.7" cy="13.9" r="4.6" />
          <circle cx="16.3" cy="7.8" r="3.45" />
          <circle cx="17.8" cy="16.8" r="2.25" className={accentClass} />
        </svg>
      );
    case "trouble-spot-care": // 반짝이는 점
      return (
        <svg {...common}>
          <path d="M10 3.3C10.7 7.2 12.6 9.1 16.5 9.8C12.6 10.5 10.7 12.4 10 16.3C9.3 12.4 7.4 10.5 3.5 9.8C7.4 9.1 9.3 7.2 10 3.3Z" />
          <path
            d="M18.4 13.9C18.7 15.9 19.7 16.9 21.7 17.2C19.7 17.5 18.7 18.5 18.4 20.5C18.1 18.5 17.1 17.5 15.1 17.2C17.1 16.9 18.1 15.9 18.4 13.9Z"
            className={accentClass}
          />
        </svg>
      );
    default: // 새 종류: 동그라미
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="6" />
        </svg>
      );
  }
}
