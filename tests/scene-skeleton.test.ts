// 확장 뼈대(80개 관절), 동작별 가상 환경 고르기, 묶음 패키지 입력 확인 검사

import { describe, expect, it } from "vitest";
import { buildSampleMotions } from "@/lib/sample-motions";
import { EXT, EXT_JOINT_COUNT, EXT_NAMES, extendFrame } from "@/lib/skeleton-ext";
import { getScene, sceneKeyFor, SCENES } from "@/lib/scenes";
import { parsePackageInput, toBuyerPackage, type Package } from "@/lib/packages";
import type { BuyerMotion } from "@/lib/motion";
import { JOINT_NAMES } from "@/lib/joints";

const samples = buildSampleMotions();
const dist = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

describe("확장 뼈대 80개 관절", () => {
  it("모든 샘플의 모든 장면이 80개 관절, 숫자는 모두 유한하다", () => {
    for (const s of samples) {
      for (const f of s.joints.frames) {
        const e = extendFrame(f);
        expect(e.length).toBe(EXT_JOINT_COUNT);
        expect(e.flat().every(Number.isFinite), s.name).toBe(true);
      }
    }
    expect(JOINT_NAMES.length + EXT_NAMES.length).toBe(EXT_JOINT_COUNT);
  });

  it("측정한 33개 관절은 그대로 두고, 손가락 끝은 손목 근처(25cm 안)에 있다", () => {
    const f = samples[0].joints.frames[0];
    const e = extendFrame(f);
    expect(e.slice(0, 33)).toEqual(f);
    for (const hand of ["left", "right"] as const) {
      const wrist = e[hand === "left" ? 15 : 16];
      for (let k = 0; k < 5; k++) expect(dist(e[EXT.finger(hand, k, 3)], wrist)).toBeLessThan(0.25);
    }
  });

  it("손가락을 많이 굽히면 손끝이 손목에 더 가까워진다", () => {
    const f = samples[0].joints.frames[0];
    const open = extendFrame(f, [0, 0]);
    const fist = extendFrame(f, [1, 1]);
    const tip = EXT.finger("right", 2, 3);
    expect(dist(fist[tip], fist[16])).toBeLessThan(dist(open[tip], open[16]));
  });
});

describe("동작별 가상 환경", () => {
  it("대표 동작은 맞는 장면을 고른다", () => {
    expect(sceneKeyFor("물걸레질", "", "home")).toBe("mop");
    expect(sceneKeyFor("설거지하기", "", "home")).toBe("dishes");
    expect(sceneKeyFor("컵 집기", "테이블 위의 컵", "home")).toBe("cup");
  });

  it("모든 샘플이 있는 장면 키를 받고, 장면을 모르면 현장 기본 장면이 나온다", () => {
    for (const s of samples) expect(SCENES[sceneKeyFor(s.name, s.description, s.site)], s.name).toBeDefined();
    expect(getScene("없는-장면")).toBe(SCENES.studio);
  });
});

describe("묶음 패키지", () => {
  const a = "11111111-1111-1111-1111-111111111111";
  const b = "22222222-2222-2222-2222-222222222222";

  it("이름·가격·동작 2개 이상을 확인한다", () => {
    expect(parsePackageInput({ name: "병원 돌봄", price: "300,000", site: "hospital", motionIds: [a, b, a] })).toMatchObject({
      ok: true,
      value: { price: 300000, motionIds: [a, b] },
    });
    expect(parsePackageInput({ name: "", price: 1000, motionIds: [a, b] }).ok).toBe(false);
    expect(parsePackageInput({ name: "하나뿐", price: 5000, motionIds: [a] }).ok).toBe(false);
    expect(parsePackageInput({ name: "현장 오류", price: 5000, site: "space", motionIds: [a, b] }).ok).toBe(false);
  });

  it("구매자에게는 판매 중인 동작만 담아 보여 주고, 2개보다 적게 남으면 숨긴다", () => {
    const pkg: Package = { id: "p", name: "묶음", description: "", site: null, price: 9000, motionIds: [a, b], status: "on_sale", createdAt: "" };
    const m = (id: string, price: number) => ({ id, name: id, price }) as BuyerMotion;
    expect(toBuyerPackage(pkg, [m(a, 5000), m(b, 7000)])?.separateTotal).toBe(12000);
    expect(toBuyerPackage(pkg, [m(a, 5000)])).toBeNull();
    expect(toBuyerPackage({ ...pkg, status: "hidden" }, [m(a, 5000), m(b, 7000)])).toBeNull();
  });
});
