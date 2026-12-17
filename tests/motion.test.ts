// 구매자에게 나가는 데이터 안전장치(toBuyerMotions) 핵심 동작 테스트

import { describe, expect, it } from "vitest";
import { toBuyerMotions, type Motion } from "@/lib/motion";

function makeMotion(overrides: Partial<Motion>): Motion {
  return {
    id: "m1",
    name: "컵 집기",
    description: "테이블 위의 컵을 집어 드는 동작",
    supportedRobots: ["휴머노이드"],
    price: 10000,
    status: "on_sale",
    providerName: "홍길동",
    videoPath: "videos/secret.mp4",
    joints: null,
    site: "home",
    dataset: null,
    rejectReason: null,
    createdAt: "2026-12-17T00:00:00.000Z",
    ...overrides,
  };
}

describe("toBuyerMotions", () => {
  it("원본 영상 위치와 영상 제공자 정보는 내보내지 않는다", () => {
    const [result] = toBuyerMotions([makeMotion({})]);
    expect(Object.keys(result).sort()).toEqual(
      ["description", "id", "name", "price", "site", "supportedRobots"],
    );
    expect(JSON.stringify(result)).not.toContain("secret.mp4");
  });

  it("판매 중이 아니거나 가격이 없는 동작은 빼고 판매 중인 것만 남긴다", () => {
    const result = toBuyerMotions([
      makeMotion({ id: "a", status: "checked" }),
      makeMotion({ id: "b", status: "approved" }),
      makeMotion({ id: "c", status: "formatted" }),
      makeMotion({ id: "d", status: "rejected" }),
      makeMotion({ id: "e", status: "on_sale", price: null }),
      makeMotion({ id: "f", status: "on_sale" }),
    ]);
    expect(result.map((m) => m.id)).toEqual(["f"]);
  });
});
