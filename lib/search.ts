// 검색 결과 정리 규칙 (PRD must 2 "AI가 지킬 규칙")
// - 검색 결과는 최대 10개
// - 정형화가 끝나 판매 중인 데이터만
// - AI가 고른 순서(관련도 높은 순)를 그대로 지킨다

export const MAX_SEARCH_RESULTS = 10;

// AI가 돌려준 동작 id 목록을 정리한다.
// 판매 중 목록에 없는 id(지어낸 id, 판매가 끝난 동작)는 버리고, 겹치는 id는 한 번만 남기고, 10개까지 자른다.
export function pickSearchResults(aiIds: unknown, onSaleIds: string[]): string[] {
  if (!Array.isArray(aiIds)) return [];
  const allowed = new Set(onSaleIds);
  const picked: string[] = [];
  for (const id of aiIds) {
    if (typeof id !== "string" || !allowed.has(id) || picked.includes(id)) continue;
    picked.push(id);
    if (picked.length === MAX_SEARCH_RESULTS) break;
  }
  return picked;
}

// 검색어 정리: 앞뒤 공백을 지우고 너무 긴 입력은 100자로 자른다. 비어 있으면 null
export function normalizeQuery(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const q = raw.trim().slice(0, 100);
  return q === "" ? null : q;
}
