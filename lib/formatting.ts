// AI 자동 정형화: MediaPipe가 찾은 장면별 관절 위치를 표준 형식(lib/joints.ts)으로 바꾼다 (PLAN 작업 9)
// 브라우저와 테스트가 같이 쓰는 순수 계산만 둔다.

import { JOINT_COUNT, JOINT_FORMAT, type JointData, type Vec3 } from "./joints";

// MediaPipe의 실제 공간 좌표 (미터, 엉덩이 가운데가 원점).
// x는 화면 오른쪽(+), y는 아래(+), z는 카메라에서 멀어질수록(+)
// visibility는 MediaPipe가 알려 주는 그 관절의 추정 신뢰도(0~1)
export type WorldPoint = { x: number; y: number; z: number; visibility?: number };

// 발 관절 (발목, 발뒤꿈치, 발끝): 바닥 높이를 정할 때 쓴다
const FOOT_JOINTS = [27, 28, 29, 30, 31, 32];
// 장면 사이 떨림을 줄이는 이동 평균 크기 (앞뒤 1장면씩)
const SMOOTH_RADIUS = 1;

// 표준 형식 좌표로 바꾼다: x는 사람의 왼쪽(+), y는 위(+), z는 앞(+).
// 카메라를 보고 선 사람의 왼쪽은 화면 오른쪽이고, 앞은 카메라 쪽이다.
export function toStandardPoint(p: WorldPoint): Vec3 {
  return [p.x, -p.y, -p.z];
}

const round3 = (n: number) => Math.round(n * 1000) / 1000;

export type FormatResult = { joints: JointData; foundRatio: number };

// 장면별 관절(사람을 못 찾은 장면은 null)을 표준 관절 데이터로 만든다.
// 빈 장면은 가까운 장면으로 채우고, 떨림을 줄이고, 가장 낮은 발 위치를 바닥(y = 0)으로 맞춘다.
// 사람을 한 장면도 못 찾으면 null
export function buildJointData(frames: (WorldPoint[] | null)[], fps: number): FormatResult | null {
  const found = frames.filter((f): f is WorldPoint[] => f !== null && f.length === JOINT_COUNT);
  if (found.length === 0 || !(fps > 0)) return null;

  // 1) 좌표 바꾸기, 빈 장면은 바로 앞 장면(맨 앞이면 처음 찾은 장면)으로 채운다
  let last: Vec3[] = found[0].map(toStandardPoint);
  const filled: Vec3[][] = frames.map((f) => {
    if (f && f.length === JOINT_COUNT) last = f.map(toStandardPoint);
    return last;
  });

  // 2) 이동 평균으로 떨림 줄이기
  const smooth: Vec3[][] = filled.map((_, i) => {
    const from = Math.max(0, i - SMOOTH_RADIUS);
    const to = Math.min(filled.length - 1, i + SMOOTH_RADIUS);
    const n = to - from + 1;
    return Array.from({ length: JOINT_COUNT }, (_, j) => {
      const sum: Vec3 = [0, 0, 0];
      for (let k = from; k <= to; k++) {
        sum[0] += filled[k][j][0];
        sum[1] += filled[k][j][1];
        sum[2] += filled[k][j][2];
      }
      return [sum[0] / n, sum[1] / n, sum[2] / n] as Vec3;
    });
  });

  // 3) 가장 낮은 발 위치를 바닥(y = 0)으로 맞추고, 밀리미터 단위로 반올림
  const floor = Math.min(...smooth.flatMap((frame) => FOOT_JOINTS.map((j) => frame[j][1])));
  const out = smooth.map((frame) => frame.map(([x, y, z]) => [round3(x), round3(y - floor), round3(z)] as Vec3));

  // 4) 추정 신뢰도: 사람을 못 찾아 앞 장면으로 채운 장면은 0. 신뢰도 값이 하나도 없으면 넣지 않는다
  const hasVisibility = found.some((f) => f.some((p) => typeof p.visibility === "number"));
  const confidence = hasVisibility
    ? frames.map((f) =>
        f && f.length === JOINT_COUNT
          ? f.map((p) => round3(Math.min(1, Math.max(0, p.visibility ?? 0))))
          : Array.from({ length: JOINT_COUNT }, () => 0),
      )
    : undefined;

  return {
    joints: { format: JOINT_FORMAT, fps: round3(fps), frames: out, ...(confidence ? { confidence } : {}) },
    foundRatio: found.length / frames.length,
  };
}
