// 역할별 첫 화면 메뉴에 쓰는 선 아이콘 모음 (그림 파일 없이 SVG로 그린다)

import type { ReactNode } from "react";

export type MenuIcon = "upload" | "videos" | "revenue" | "review" | "format" | "sales" | "products" | "archive";

const PATHS: Record<MenuIcon, ReactNode> = {
  // 판매 상품·패키지: 겹친 상자
  products: (
    <>
      <path d="M3 8l9-5 9 5-9 5z" />
      <path d="M3 8v8l9 5 9-5V8" />
      <path d="M12 13v8" />
    </>
  ),
  // 원본 보관함: 서랍 상자
  archive: (
    <>
      <rect x="3" y="4" width="18" height="5" rx="1" />
      <path d="M5 9v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9" />
      <path d="M10 13h4" />
    </>
  ),
  // 영상 올리기: 위쪽 화살표와 받침
  upload: (
    <>
      <path d="M12 16V4" />
      <path d="m6 10 6-6 6 6" />
      <path d="M4 20h16" />
    </>
  ),
  // 내 영상: 필름 조각
  videos: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="m10 9 5 3-5 3z" />
    </>
  ),
  // 수익 내역: 올라가는 막대
  revenue: (
    <>
      <path d="M4 20V10" />
      <path d="M10 20V4" />
      <path d="M16 20v-7" />
      <path d="M22 20H2" />
    </>
  ),
  // 검수: 방패와 체크
  review: (
    <>
      <path d="M12 3 4 6v6c0 4.5 3.4 8 8 9 4.6-1 8-4.5 8-9V6z" />
      <path d="m8.5 12 2.5 2.5 4.5-5" />
    </>
  ),
  // 정형화: 관절이 이어진 뼈대
  format: (
    <>
      <circle cx="12" cy="4.5" r="2" />
      <path d="M12 7v7" />
      <path d="m6 10 6-1 6 1" />
      <path d="m8 21 4-7 4 7" />
    </>
  ),
  // 판매 현황: 원형 차트
  sales: (
    <>
      <path d="M12 3a9 9 0 1 0 9 9h-9z" />
      <path d="M15 3.5A9 9 0 0 1 20.5 9H15z" />
    </>
  ),
};

export default function MenuIconSvg({ name, className }: { name: MenuIcon; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className={className}
    >
      {PATHS[name]}
    </svg>
  );
}
