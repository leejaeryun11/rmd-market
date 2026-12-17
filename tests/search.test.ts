// 검색 결과 정리 규칙(PRD must 2) 핵심 동작 테스트: 최대 10개, 판매 중인 것만, 순서 유지

import { describe, expect, it } from "vitest";
import { normalizeQuery, pickSearchResults } from "@/lib/search";

const onSale = Array.from({ length: 15 }, (_, i) => `id-${i}`);

describe("pickSearchResults", () => {
  it("판매 중 목록에 없는 id(지어낸 id, 판매 끝난 동작)는 버리고 순서는 지킨다", () => {
    expect(pickSearchResults(["id-3", "fake", "id-1"], onSale)).toEqual(["id-3", "id-1"]);
  });

  it("결과는 최대 10개까지, 겹친 id는 한 번만 남긴다", () => {
    const ids = ["id-0", "id-0", ...onSale];
    const result = pickSearchResults(ids, onSale);
    expect(result).toHaveLength(10);
    expect(new Set(result).size).toBe(10);
  });

  it("AI 응답이 목록 모양이 아니면 결과 0개로 본다", () => {
    expect(pickSearchResults(undefined, onSale)).toEqual([]);
    expect(pickSearchResults("id-1", onSale)).toEqual([]);
  });
});

describe("normalizeQuery", () => {
  it("빈 검색어는 null, 앞뒤 공백은 지운다", () => {
    expect(normalizeQuery("   ")).toBeNull();
    expect(normalizeQuery(undefined)).toBeNull();
    expect(normalizeQuery("  컵 집기 ")).toBe("컵 집기");
  });
});
