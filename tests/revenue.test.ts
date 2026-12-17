// 수익 배분 테스트 (영상 제공자 70%, R.M.D Market 30%)

import { describe, expect, it } from "vitest";
import { splitRevenue, summarizeSales } from "@/lib/revenue";

describe("수익 배분", () => {
  it("판매 금액을 70%와 30%로 나눈다", () => {
    expect(splitRevenue(50000)).toEqual({ provider: 35000, platform: 15000 });
  });
  it("나누어떨어지지 않아도 두 몫의 합은 판매 금액과 같다", () => {
    const s = splitRevenue(999);
    expect(s.provider + s.platform).toBe(999);
    expect(s.provider).toBe(699);
  });
  it("동작별로 모으고 전체 합계를 낸다", () => {
    const sum = summarizeSales([
      { motionId: "a", motionName: "컵 집기", providerName: "김민지", amount: 50000 },
      { motionId: "a", motionName: "컵 집기", providerName: "김민지", amount: 50000 },
      { motionId: "b", motionName: "제자리 점프", providerName: "김민지", amount: 150000 },
    ]);
    expect(sum.rows.map((r) => [r.motionName, r.count, r.total])).toEqual([
      ["제자리 점프", 1, 150000],
      ["컵 집기", 2, 100000],
    ]);
    expect(sum).toMatchObject({ count: 3, total: 250000, provider: 175000, platform: 75000 });
  });
});
