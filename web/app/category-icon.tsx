// 첫 화면 종류 칸에 넣는 작은 아이콘 (docs/07_design.md, 05_decisions.md 8번 "나중에 할 것")
// 제품 사진이 아니라 종류를 알려 주는 그림이다. 선은 글자색(currentColor)으로 그린다.
const common = {
  width: 36,
  height: 36,
  viewBox: "0 0 36 36",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

export function CategoryIcon({ slug }: { slug: string }) {
  switch (slug) {
    case "moisture-cream": // 크림 통 + 물방울
      return (
        <svg {...common}>
          <rect x="7" y="17" width="22" height="12" rx="4" />
          <rect x="9" y="12" width="18" height="5" rx="2" />
          <path d="M18 4c-2 3-3 4.5-3 6a3 3 0 0 0 6 0c0-1.5-1-3-3-6Z" />
        </svg>
      );
    case "sunscreen": // 해
      return (
        <svg {...common}>
          <circle cx="18" cy="18" r="6" />
          <path d="M18 4v4M18 28v4M4 18h4M28 18h4M8 8l2.8 2.8M25.2 25.2 28 28M8 28l2.8-2.8M25.2 10.8 28 8" />
        </svg>
      );
    case "cleansing-foam": // 거품
      return (
        <svg {...common}>
          <circle cx="13" cy="20" r="7" />
          <circle cx="24" cy="13" r="5" />
          <circle cx="26" cy="25" r="3" />
        </svg>
      );
    case "trouble-spot-care": // 반짝이는 점
      return (
        <svg {...common}>
          <path d="M16 6c1 6 3 8 9 9-6 1-8 3-9 9-1-6-3-8-9-9 6-1 8-3 9-9Z" />
          <path d="M27 22c.4 2.2 1.3 3.1 3.5 3.5-2.2.4-3.1 1.3-3.5 3.5-.4-2.2-1.3-3.1-3.5-3.5 2.2-.4 3.1-1.3 3.5-3.5Z" />
        </svg>
      );
    default: // 새 종류: 동그라미
      return (
        <svg {...common}>
          <circle cx="18" cy="18" r="9" />
        </svg>
      );
  }
}
