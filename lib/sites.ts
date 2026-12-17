// 동작 데이터를 쓰이는 현장별로 나눈다: 가정·공장·병원·공통 동작
// 화면(구매자 목록 필터, 운영자 판매 등록)과 서버(현장 분류 AI)가 같이 쓴다

export const SITES = ["home", "factory", "hospital", "common"] as const;
export type Site = (typeof SITES)[number];

export const SITE_LABEL: Record<Site, string> = {
  home: "가정",
  factory: "공장",
  hospital: "병원",
  common: "공통 동작",
};

export const SITE_DESCRIPTION: Record<Site, string> = {
  home: "집안일·생활 도우미 로봇",
  factory: "조립·운반·물류 로봇",
  hospital: "돌봄·재활·의료 보조 로봇",
  common: "걷기·앉기처럼 어디서나 쓰는 기본 동작",
};

export function isSite(value: unknown): value is Site {
  return typeof value === "string" && (SITES as readonly string[]).includes(value);
}

// 현장 분류 AI를 쓸 수 없을 때 쓰는 낱말 규칙 (먼저 맞는 현장을 고른다)
const KEYWORDS: [Site, string[]][] = [
  ["hospital", ["병원", "환자", "휠체어", "재활", "간호", "침대", "부축", "소독", "체온", "약", "의료", "주사"]],
  ["factory", ["공장", "조립", "나사", "레버", "컨베이어", "상자", "망치", "부품", "카트", "물류", "용접", "선반에서", "포장"]],
  ["home", ["가정", "집", "컵", "설거지", "빨래", "청소", "걸레", "문 열", "요리", "식탁", "이불", "화분", "냉장고"]],
];

export function guessSite(text: string): Site {
  for (const [site, words] of KEYWORDS) {
    if (words.some((w) => text.includes(w))) return site;
  }
  return "common";
}
