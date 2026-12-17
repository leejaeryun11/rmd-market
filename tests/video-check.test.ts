// 촬영 기준 검사 규칙 테스트 (PRD must 1: 형식·크기, 길이 5~60초, 전신 90%, 확신도 80%, 가장 크게 움직이는 사람)

import { describe, expect, it } from "vitest";
import { checkVideoFile, judgeVideo, pickActor, summarizePoses, type Pose } from "@/lib/video-check";

// 화면 가운데(cx)에 서 있는 전신 자세. visibility를 바꿔 인식 점수를 조절한다
function standing(cx: number, visibility = 0.95, armY = 0.4): Pose {
  return Array.from({ length: 33 }, (_, i) => ({ x: cx, y: i === 15 || i === 16 ? armY : 0.1 + (i / 33) * 0.8, visibility }));
}
// 상반신만 보이는 자세: 무릎·발목이 화면 아래로 벗어나 있다
function upperBody(cx: number): Pose {
  return standing(cx).map((p, i) => (i >= 25 && i <= 32 ? { ...p, y: 1.3, visibility: 0.2 } : p));
}

describe("파일 형식·크기 검사", () => {
  it("100MB 이하 mp4·mov는 받는다", () => {
    expect(checkVideoFile({ name: "a.mp4", size: 1000 })).toEqual([]);
    expect(checkVideoFile({ name: "b.MOV", size: 100 * 1024 * 1024 })).toEqual([]);
  });
  it("avi와 100MB 넘는 파일은 이유와 함께 받지 않는다", () => {
    expect(checkVideoFile({ name: "c.avi", size: 1000 })[0]).toContain(".avi");
    expect(checkVideoFile({ name: "d.mp4", size: 100 * 1024 * 1024 + 1 })[0]).toContain("100MB");
  });
});

describe("판정", () => {
  const good = { personFound: true, fullBodyRatio: 1, confidence: 0.95 };
  it("10초 전신 영상은 통과", () => {
    expect(judgeVideo({ durationSec: 10, ...good })).toEqual({ passed: true, reasons: [] });
  });
  it("길이 5초 미만·60초 초과는 통과 못 함", () => {
    expect(judgeVideo({ durationSec: 3, ...good }).reasons[0]).toContain("5초 이상");
    expect(judgeVideo({ durationSec: 61, ...good }).passed).toBe(false);
    expect(judgeVideo({ durationSec: 5, ...good }).passed).toBe(true);
  });
  it("전신 90% 미만, 확신도 80% 미만은 이유와 함께 통과 못 함", () => {
    const r = judgeVideo({ durationSec: 10, personFound: true, fullBodyRatio: 0.89, confidence: 0.79 });
    expect(r.passed).toBe(false);
    expect(r.reasons).toHaveLength(2);
    expect(judgeVideo({ durationSec: 10, personFound: true, fullBodyRatio: 0.9, confidence: 0.8 }).passed).toBe(true);
  });
});

describe("관절 인식 결과 요약", () => {
  it("상반신만 나온 영상은 전신 비율이 0", () => {
    const s = summarizePoses(Array.from({ length: 10 }, () => [upperBody(0.5)]));
    expect(s.fullBodyRatio).toBe(0);
    expect(judgeVideo({ durationSec: 10, ...s }).passed).toBe(false);
  });
  it("사람이 없는 장면은 전신·확신도 모두 0점으로 센다", () => {
    const frames = [...Array.from({ length: 8 }, () => [standing(0.5)]), [], []];
    const s = summarizePoses(frames);
    expect(s.fullBodyRatio).toBeCloseTo(0.8);
    expect(s.confidence).toBeCloseTo(0.95 * 0.8);
  });
  it("여러 명이면 가장 크게 움직이는 사람을 고른다", () => {
    // 왼쪽 사람은 가만히, 오른쪽 사람은 팔을 위아래로 움직인다
    const frames = Array.from({ length: 10 }, (_, f) => [standing(0.2), standing(0.8, 0.9, f % 2 ? 0.2 : 0.6)]);
    const actor = pickActor(frames);
    expect(actor.every((p) => p !== null && p[0].x === 0.8)).toBe(true);
  });
});
