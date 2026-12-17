// 원본 영상 30일 보관 규칙 테스트

import { describe, expect, it } from "vitest";
import { isExpired } from "@/lib/retention";

describe("원본 영상 30일 보관", () => {
  const now = new Date("2026-12-31T00:00:00Z");
  it("31일 전에 올린 영상은 지운다", () => {
    expect(isExpired("2026-11-30T00:00:00Z", now)).toBe(true);
  });
  it("29일 전에 올린 영상은 남긴다", () => {
    expect(isExpired("2026-12-02T00:00:00Z", now)).toBe(false);
  });
  it("날짜를 읽을 수 없으면 지우지 않는다", () => {
    expect(isExpired("잘못된 날짜", now)).toBe(false);
  });
});
