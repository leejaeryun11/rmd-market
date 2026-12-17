// 정형화된 관절 좌표(lib/joints.ts)에서 로봇 학습에 쓰는 8가지 움직임 데이터를 계산한다.
// 몸 위치, 관절 위치, 관절 회전, 손 모양, 몸 중심 이동, 물체 위치, 동작 시간, 추정 신뢰도.
// 서버(상세 화면·내려받기 파일)와 테스트가 같이 쓰는 순수 계산만 둔다.

import type { JointData, Vec3 } from "./joints";

export const DATASET_FORMAT = "rmd-motion-dataset-v1";

// 굽힘 각도를 재는 관절: [이름, 앞 관절, 가운데 관절, 뒤 관절] (가운데 관절에서 잰 사이각, 180°면 쭉 편 상태)
const ROTATION_JOINTS: [string, number, number, number][] = [
  ["왼어깨", 23, 11, 13],
  ["오른어깨", 24, 12, 14],
  ["왼팔꿈치", 11, 13, 15],
  ["오른팔꿈치", 12, 14, 16],
  ["왼엉덩이", 11, 23, 25],
  ["오른엉덩이", 12, 24, 26],
  ["왼무릎", 23, 25, 27],
  ["오른무릎", 24, 26, 28],
  ["왼발목", 25, 27, 31],
  ["오른발목", 26, 28, 32],
];

// 손: 손목, 엄지, 검지, 새끼손가락 (MediaPipe Pose가 주는 손 관절은 이 4개뿐이다)
const HANDS = {
  left: { wrist: 15, thumb: 21, index: 19, pinky: 17 },
  right: { wrist: 16, thumb: 22, index: 20, pinky: 18 },
} as const;

// 발이 바닥에 닿았다고 보는 높이 (미터)
const CONTACT_HEIGHT = 0.04;

type HandFrame = { thumb: Vec3; index: Vec3; pinky: Vec3 }; // 손목 기준 상대 위치

export type MotionEvent = { time: number; label: string };

export type MotionDataset = {
  format: typeof DATASET_FORMAT;
  timestamp: number[]; // 장면별 시각(초)
  bodyPosition: { center: Vec3[]; height: number[] }; // 어깨·엉덩이 4점의 가운데, 몸 높이(미터)
  jointRotation: { joints: string[]; angleDeg: number[][] }; // 장면별 [관절 순서대로 굽힘 각도]
  handPose: { left: HandFrame[]; right: HandFrame[] };
  rootMotion: { position: Vec3[]; headingDeg: number[]; distance: number; speed: number }; // 첫 장면 기준 엉덩이 가운데 이동
  objectPosition: null; // 영상 속 물체는 추적하지 않는다
  confidence: { perFrame: number[]; mean: number } | null; // 실제 영상을 정형화한 데이터에만 있다
  events: MotionEvent[]; // 발 디딤 같은 동작 이벤트 라벨
};

const r3 = (n: number) => Math.round(n * 1000) / 1000;
const r1 = (n: number) => Math.round(n * 10) / 10;
const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const len = (a: Vec3) => Math.hypot(a[0], a[1], a[2]);
const round3v = (a: Vec3): Vec3 => [r3(a[0]), r3(a[1]), r3(a[2])];

function mid(...points: Vec3[]): Vec3 {
  const s: Vec3 = [0, 0, 0];
  for (const p of points) {
    s[0] += p[0];
    s[1] += p[1];
    s[2] += p[2];
  }
  return [s[0] / points.length, s[1] / points.length, s[2] / points.length];
}

// 가운데 관절 b에서 a와 c 사이의 각도(도)
export function angleAt(a: Vec3, b: Vec3, c: Vec3): number {
  const u = sub(a, b);
  const v = sub(c, b);
  const d = len(u) * len(v);
  if (d === 0) return 180;
  const cos = Math.min(1, Math.max(-1, (u[0] * v[0] + u[1] * v[1] + u[2] * v[2]) / d));
  return (Math.acos(cos) * 180) / Math.PI;
}

export function buildMotionDataset(joints: JointData): MotionDataset {
  const { frames, fps } = joints;
  const timestamp = frames.map((_, i) => r3(i / fps));

  const center = frames.map((f) => round3v(mid(f[11], f[12], f[23], f[24])));
  const height = frames.map((f) => {
    const ys = f.map((p) => p[1]);
    return r3(Math.max(...ys) - Math.min(...ys));
  });

  const angleDeg = frames.map((f) => ROTATION_JOINTS.map(([, a, b, c]) => r1(angleAt(f[a], f[b], f[c]))));

  const hand = (side: keyof typeof HANDS) =>
    frames.map((f) => {
      const h = HANDS[side];
      return {
        thumb: round3v(sub(f[h.thumb], f[h.wrist])),
        index: round3v(sub(f[h.index], f[h.wrist])),
        pinky: round3v(sub(f[h.pinky], f[h.wrist])),
      };
    });

  // 몸 중심 이동: 엉덩이 가운데를 첫 장면 기준으로 (높이는 바닥 기준 그대로)
  const hips = frames.map((f) => mid(f[23], f[24]));
  const start = hips[0];
  const position = hips.map((p) => round3v([p[0] - start[0], p[1], p[2] - start[2]]));
  // 바라보는 방향: 왼쪽 엉덩이 방향과 위쪽의 외적이 앞쪽. 0°는 처음 기준의 앞(+z)
  const headingDeg = frames.map((f) => {
    const left = sub(f[23], f[24]);
    return r1((Math.atan2(-left[2], left[0]) * 180) / Math.PI);
  });
  let distance = 0;
  for (let i = 1; i < hips.length; i++) {
    distance += Math.hypot(hips[i][0] - hips[i - 1][0], hips[i][2] - hips[i - 1][2]);
  }
  const duration = frames.length / fps;

  const confidence = joints.confidence
    ? (() => {
        const perFrame = joints.confidence.map((c) => r3(c.reduce((s, n) => s + n, 0) / c.length));
        return { perFrame, mean: r3(perFrame.reduce((s, n) => s + n, 0) / perFrame.length) };
      })()
    : null;

  return {
    format: DATASET_FORMAT,
    timestamp,
    bodyPosition: { center, height },
    jointRotation: { joints: ROTATION_JOINTS.map(([name]) => name), angleDeg },
    handPose: { left: hand("left"), right: hand("right") },
    rootMotion: { position, headingDeg, distance: r3(distance), speed: r3(distance / duration) },
    objectPosition: null,
    confidence,
    events: footEvents(frames, fps),
  };
}

// 발이 바닥에서 떨어져 있다가 닿는 순간을 "왼발 디딤"·"오른발 디딤" 이벤트로 남긴다
export function footEvents(frames: Vec3[][], fps: number): MotionEvent[] {
  const events: MotionEvent[] = [];
  for (const [label, joints] of [
    ["왼발 디딤", [27, 29, 31]],
    ["오른발 디딤", [28, 30, 32]],
  ] as const) {
    let wasDown = true; // 처음부터 닿아 있는 것은 이벤트로 치지 않는다
    frames.forEach((f, i) => {
      const down = Math.min(...joints.map((j) => f[j][1])) <= CONTACT_HEIGHT;
      if (down && !wasDown) events.push({ time: r3(i / fps), label });
      wasDown = down;
    });
  }
  return events.sort((a, b) => a.time - b.time);
}

// 상세 화면에 보여 줄 8가지 항목 요약
export type DataItem = { key: string; title: string; meaning: string; included: boolean; detail: string };

export function summarizeDataset(joints: JointData, ds: MotionDataset): DataItem[] {
  const n = joints.frames.length;
  const duration = n / joints.fps;
  const meanHeight = ds.bodyPosition.height.reduce((s, h) => s + h, 0) / n;

  // 가장 크게 움직인 관절 (각도 범위가 가장 큰 것)
  let best = { name: "", min: 0, max: 0 };
  ds.jointRotation.joints.forEach((name, j) => {
    const values = ds.jointRotation.angleDeg.map((a) => a[j]);
    const min = Math.min(...values);
    const max = Math.max(...values);
    if (max - min > best.max - best.min) best = { name, min, max };
  });

  return [
    {
      key: "Body Position",
      title: "몸의 위치",
      meaning: "어깨·엉덩이 가운데로 잰 몸 전체의 위치와 높이",
      included: true,
      detail: `${n}장면 · 몸 높이 평균 ${meanHeight.toFixed(2)}m`,
    },
    {
      key: "Joint Position",
      title: "관절 위치",
      meaning: "장면마다 관절 33개의 3차원 좌표 (미터)",
      included: true,
      detail: `관절 33개 × ${n}장면 (x·y·z)`,
    },
    {
      key: "Joint Rotation",
      title: "관절 회전",
      meaning: "어깨·팔꿈치·엉덩이·무릎·발목 10곳의 굽힘 각도",
      included: true,
      detail: best.name
        ? `가장 크게 움직인 관절: ${best.name} ${Math.round(best.min)}°→${Math.round(best.max)}°`
        : "관절 10곳 굽힘 각도",
    },
    {
      key: "Hand Pose",
      title: "손가락 움직임",
      meaning: "손목 기준 엄지·검지·새끼손가락 끝 위치 (양손)",
      included: true,
      detail: "손가락 3점 × 양손 (손가락 마디 하나하나는 없어요)",
    },
    {
      key: "Root Motion",
      title: "신체 중심 이동",
      meaning: "엉덩이 가운데의 이동 경로와 바라보는 방향",
      included: true,
      detail: `이동 ${ds.rootMotion.distance.toFixed(2)}m · 평균 ${ds.rootMotion.speed.toFixed(2)}m/s`,
    },
    {
      key: "Object Position",
      title: "물체 위치",
      meaning: "동작에 쓰인 물체(컵 등)의 위치",
      included: false,
      detail: "영상 속 물체는 추적하지 않아 이 상품에는 없어요",
    },
    {
      key: "Timestamp",
      title: "동작 시간",
      meaning: "장면마다 동작이 시작된 뒤 몇 초인지",
      included: true,
      detail: `0초 ~ ${duration.toFixed(2)}초 · 초당 ${joints.fps}장면`,
    },
    {
      key: "Confidence",
      title: "추정 신뢰도",
      meaning: "AI가 관절 위치를 얼마나 확신하는지 (0~1)",
      included: ds.confidence !== null,
      detail: ds.confidence
        ? `평균 ${ds.confidence.mean.toFixed(2)} (장면별·관절별)`
        : "가상 샘플 데이터라 없어요 (실제 영상을 정형화하면 들어가요)",
    },
  ];
}
