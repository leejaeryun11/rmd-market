// AI ② 로봇 학습 데이터 변환기와 현장 분류 규칙, 현장별 샘플 동작 검사

import { describe, expect, it } from "vitest";
import { buildSampleMotions } from "@/lib/sample-motions";
import { convertForRobot, isRobotDataset, STATE_NAMES } from "@/lib/robot-training";
import { guessSite, isSite, SITES } from "@/lib/sites";
import type { JointData } from "@/lib/joints";

const samples = buildSampleMotions();

describe("로봇 학습 데이터 변환", () => {
  it("모든 샘플 동작이 품질 검사를 통과한다", () => {
    for (const s of samples) {
      const r = convertForRobot(s.joints);
      const failed = r.quality.checks.filter((c) => !c.ok).map((c) => `${c.label}: ${c.detail}`);
      expect(failed, s.name).toEqual([]);
    }
  });

  it("관찰값과 행동값은 장면 수만큼, 값은 20개씩이고 행동값은 다음 장면의 관찰값이다", () => {
    const joints = samples[0].joints;
    const { episode } = convertForRobot(joints);
    expect(episode.length).toBe(joints.frames.length);
    expect(episode.stateNames).toEqual(STATE_NAMES);
    expect(episode.observation[0]).toHaveLength(20);
    expect(episode.action[0]).toEqual(episode.observation[1]);
    expect(episode.action.at(-1)).toEqual(episode.observation.at(-1));
    expect(episode.stats.mean).toHaveLength(20);
  });

  it("1초보다 짧거나 추정 신뢰도가 낮으면 품질 검사에서 떨어진다", () => {
    const base = samples[0].joints;
    const short: JointData = { ...base, frames: base.frames.slice(0, 10) };
    expect(convertForRobot(short).quality.passed).toBe(false);
    const lowConfidence: JointData = { ...base, confidence: base.frames.map(() => Array(33).fill(0.2)) };
    const r = convertForRobot(lowConfidence);
    expect(r.quality.passed).toBe(false);
    expect(r.quality.checks.find((c) => c.label === "추정 신뢰도")?.ok).toBe(false);
  });

  it("관절이 갑자기 튀면 품질 검사에서 떨어진다", () => {
    const base = samples[0].joints;
    const frames = base.frames.map((f, i) => (i === 5 ? f.map(([x, y, z]) => [x + 2, y, z] as [number, number, number]) : f));
    const r = convertForRobot({ ...base, frames });
    expect(r.quality.checks.find((c) => c.label === "관절 튐 없음")?.ok).toBe(false);
  });

  it("변환 결과 모양 확인", () => {
    expect(isRobotDataset(convertForRobot(samples[0].joints))).toBe(true);
    expect(isRobotDataset({ format: "x" })).toBe(false);
    expect(isRobotDataset(null)).toBe(false);
  });
});

describe("현장 분류", () => {
  it("낱말 규칙으로 가정·공장·병원·공통을 나눈다", () => {
    expect(guessSite("휠체어 밀기")).toBe("hospital");
    expect(guessSite("컨베이어 물건 옮기기")).toBe("factory");
    expect(guessSite("식탁 위 컵 집기")).toBe("home");
    expect(guessSite("제자리 점프")).toBe("common");
  });

  it("정해진 현장 값만 받는다", () => {
    expect(isSite("home")).toBe(true);
    expect(isSite("office")).toBe(false);
    expect(isSite(undefined)).toBe(false);
  });

  it("샘플은 현장마다 5개 이상이고 이름이 겹치지 않는다", () => {
    for (const site of SITES) {
      expect(samples.filter((s) => s.site === site).length, site).toBeGreaterThanOrEqual(5);
    }
    expect(new Set(samples.map((s) => s.name)).size).toBe(samples.length);
    expect(samples.length).toBeGreaterThanOrEqual(30);
  });
});
