// 관절 좌표에서 8가지 움직임 데이터를 계산하는 부분 검사

import { describe, expect, it } from "vitest";
import { angleAt, buildMotionDataset, footEvents, summarizeDataset } from "@/lib/motion-dataset";
import { isJointData, JOINT_FORMAT, type JointData, type Vec3 } from "@/lib/joints";
import { buildSampleMotions } from "@/lib/sample-motions";
import { buildJointData } from "@/lib/formatting";

const walk = buildSampleMotions().find((m) => m.name.includes("걷기")) ?? buildSampleMotions()[0];

describe("움직임 데이터 계산", () => {
  it("관절 사이각을 도 단위로 잰다", () => {
    expect(angleAt([1, 0, 0], [0, 0, 0], [0, 1, 0])).toBeCloseTo(90);
    expect(angleAt([1, 0, 0], [0, 0, 0], [-1, 0, 0])).toBeCloseTo(180);
  });

  it("장면 수만큼 시각·몸 위치·관절 각도·손 모양을 만든다", () => {
    const ds = buildMotionDataset(walk.joints);
    const n = walk.joints.frames.length;
    expect(ds.timestamp).toHaveLength(n);
    expect(ds.timestamp[1]).toBeCloseTo(1 / walk.joints.fps, 3);
    expect(ds.bodyPosition.center).toHaveLength(n);
    expect(ds.jointRotation.angleDeg[0]).toHaveLength(ds.jointRotation.joints.length);
    expect(ds.handPose.left).toHaveLength(n);
    expect(ds.rootMotion.position[0]).toEqual([0, expect.any(Number), 0]);
    expect(ds.objectPosition).toBeNull();
    expect(ds.confidence).toBeNull(); // 가상 샘플에는 신뢰도가 없다
  });

  it("발이 떴다가 바닥에 닿는 순간을 이벤트로 남긴다", () => {
    const frame = (leftY: number): Vec3[] =>
      Array.from({ length: 33 }, (_, j) => [0, [27, 29, 31].includes(j) ? leftY : j >= 27 ? 0 : 1, 0] as Vec3);
    const events = footEvents([frame(0), frame(0.2), frame(0.2), frame(0)], 10);
    expect(events).toEqual([{ time: 0.3, label: "왼발 디딤" }]);
  });

  it("8가지 항목을 요약하고 물체 위치는 미포함으로 표시한다", () => {
    const items = summarizeDataset(walk.joints, buildMotionDataset(walk.joints));
    expect(items.map((i) => i.key)).toEqual([
      "Body Position", "Joint Position", "Joint Rotation", "Hand Pose",
      "Root Motion", "Object Position", "Timestamp", "Confidence",
    ]);
    expect(items.find((i) => i.key === "Object Position")?.included).toBe(false);
  });

  it("실제 영상 정형화 결과에는 관절별 신뢰도가 들어가고 형식 검사를 통과한다", () => {
    const pose = Array.from({ length: 33 }, (_, j) => ({ x: 0, y: -j / 33, z: 0, visibility: 0.9 }));
    const result = buildJointData([pose, null], 15);
    expect(result?.joints.confidence?.[0][0]).toBe(0.9);
    expect(result?.joints.confidence?.[1][0]).toBe(0); // 사람을 못 찾은 장면
    expect(isJointData(result?.joints)).toBe(true);
    const ds = buildMotionDataset(result!.joints);
    expect(ds.confidence?.mean).toBeCloseTo(0.45);
  });

  it("범위를 벗어난 신뢰도는 형식 검사에서 막는다", () => {
    const bad: JointData = { format: JOINT_FORMAT, fps: 10, frames: [walk.joints.frames[0]], confidence: [Array(33).fill(2)] };
    expect(isJointData(bad)).toBe(false);
  });
});
