// AI 정형화 좌표 변환 테스트: 표준 형식(장면별 33개 관절, 바닥 y = 0)으로 바뀌는지

import { describe, expect, it } from "vitest";
import { buildJointData, type WorldPoint } from "@/lib/formatting";
import { isJointData } from "@/lib/joints";

// 서 있는 사람: 머리(0번)는 엉덩이보다 0.7m 위, 발(27~32번)은 0.9m 아래. MediaPipe는 아래가 +y
function person(shift = 0): WorldPoint[] {
  return Array.from({ length: 33 }, (_, i) => ({ x: 0.1 + shift, y: i >= 27 ? 0.9 : i === 0 ? -0.7 : 0, z: 0.2 }));
}

describe("정형화 결과 만들기", () => {
  it("표준 형식으로 바꾸고 발을 바닥(y = 0)에 맞춘다", () => {
    const r = buildJointData([person(), person(), person()], 15)!;
    expect(isJointData(r.joints)).toBe(true);
    expect(r.joints.frames).toHaveLength(3);
    expect(r.joints.frames[0][27][1]).toBe(0); // 발은 바닥
    expect(r.joints.frames[0][0][1]).toBeCloseTo(1.6); // 머리는 위(+y)로 1.6m
    expect(r.joints.frames[0][0][2]).toBeCloseTo(-0.2); // 카메라에서 먼 쪽은 뒤(-z)
    expect(r.foundRatio).toBe(1);
  });
  it("사람을 못 찾은 장면은 가까운 장면으로 채운다", () => {
    const r = buildJointData([null, person(), null, person()], 15)!;
    expect(r.joints.frames).toHaveLength(4);
    expect(r.foundRatio).toBe(0.5);
    expect(isJointData(r.joints)).toBe(true);
  });
  it("한 장면도 못 찾으면 null", () => {
    expect(buildJointData([null, null], 15)).toBeNull();
  });
});
