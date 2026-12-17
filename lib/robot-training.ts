// AI ② 로봇 학습 데이터 변환기의 계산 부분
// 정형화된 관절 벡터(lib/joints.ts)를 로봇이 바로 학습(모방 학습)에 쓸 수 있는 모양으로 바꾼다.
//  1) 움직임 데이터 8가지 계산 (lib/motion-dataset.ts)
//  2) 학습 에피소드: 장면마다 "지금 자세(관찰값)"와 "다음 장면 목표 자세(행동값)" 짝을 만든다
//  3) 정규화 통계: 값마다 평균·표준편차·최소·최대 (로봇 학습 때 값의 크기를 맞추는 데 쓴다)
//  4) 품질 검사: 길이, 값 이상, 몸 크기, 관절 튐, 추정 신뢰도
// 브라우저(진행 단계 표시)와 서버(저장 전 다시 계산)와 테스트가 같이 쓰는 순수 계산만 둔다.

import type { JointData } from "./joints";
import { buildMotionDataset, type MotionDataset } from "./motion-dataset";

export const ROBOT_DATASET_FORMAT = "rmd-robot-dataset-v1";
export const EPISODE_FORMAT = "rmd-robot-episode-v1";

// 학습 에피소드의 값 이름 (관찰값·행동값이 이 순서를 따른다)
// 관절 굽힘 10개 + 몸 중심 위치 3개 + 바라보는 방향 1개 + 양손목 위치(몸 중심 기준) 6개 = 20개
export const STATE_NAMES = [
  "왼어깨 각도", "오른어깨 각도", "왼팔꿈치 각도", "오른팔꿈치 각도",
  "왼엉덩이 각도", "오른엉덩이 각도", "왼무릎 각도", "오른무릎 각도",
  "왼발목 각도", "오른발목 각도",
  "중심 x", "중심 y", "중심 z", "방향",
  "왼손목 x", "왼손목 y", "왼손목 z", "오른손목 x", "오른손목 y", "오른손목 z",
];

export type RobotEpisode = {
  format: typeof EPISODE_FORMAT;
  fps: number;
  length: number; // 장면 수
  stateNames: string[];
  observation: number[][]; // 장면마다 지금 자세 (STATE_NAMES 순서)
  action: number[][]; // 장면마다 다음 장면의 목표 자세 (마지막 장면은 자기 자신)
  stats: { mean: number[]; std: number[]; min: number[]; max: number[] };
};

export type QualityCheck = { label: string; ok: boolean; detail: string };
export type QualityReport = { passed: boolean; checks: QualityCheck[] };

export type RobotDataset = {
  format: typeof ROBOT_DATASET_FORMAT;
  motion: MotionDataset;
  episode: RobotEpisode;
  quality: QualityReport;
};

// 품질 기준
const MIN_SECONDS = 1; // 1초보다 짧으면 학습에 쓰기 어렵다
const BODY_HEIGHT_RANGE: [number, number] = [0.5, 2.5]; // 몸 높이 평균(미터)
const MAX_JUMP_PER_SEC = 15; // 관절 하나가 1초에 15m 넘게 움직이면 잘못 잡힌 것으로 본다
const MIN_CONFIDENCE = 0.5; // 추정 신뢰도 평균

const r3 = (n: number) => Math.round(n * 1000) / 1000;

// 2) 학습 에피소드 만들기
export function buildEpisode(joints: JointData, ds: MotionDataset): RobotEpisode {
  const observation = joints.frames.map((f, i) => {
    const c = ds.bodyPosition.center[i];
    const wrist = (j: number) => [r3(f[j][0] - c[0]), r3(f[j][1] - c[1]), r3(f[j][2] - c[2])];
    return [
      ...ds.jointRotation.angleDeg[i],
      ...ds.rootMotion.position[i],
      ds.rootMotion.headingDeg[i],
      ...wrist(15),
      ...wrist(16),
    ];
  });
  const action = observation.map((_, i) => [...observation[Math.min(i + 1, observation.length - 1)]]);

  const dims = STATE_NAMES.length;
  const mean: number[] = [];
  const std: number[] = [];
  const min: number[] = [];
  const max: number[] = [];
  for (let d = 0; d < dims; d++) {
    const values = observation.map((o) => o[d]);
    const m = values.reduce((s, v) => s + v, 0) / values.length;
    mean.push(r3(m));
    std.push(r3(Math.sqrt(values.reduce((s, v) => s + (v - m) ** 2, 0) / values.length)));
    min.push(r3(Math.min(...values)));
    max.push(r3(Math.max(...values)));
  }

  return {
    format: EPISODE_FORMAT,
    fps: joints.fps,
    length: observation.length,
    stateNames: [...STATE_NAMES],
    observation,
    action,
    stats: { mean, std, min, max },
  };
}

// 4) 품질 검사
export function checkQuality(joints: JointData, ds: MotionDataset, episode: RobotEpisode): QualityReport {
  const n = joints.frames.length;
  const seconds = n / joints.fps;
  const meanHeight = ds.bodyPosition.height.reduce((s, h) => s + h, 0) / n;

  let maxStep = 0;
  for (let i = 1; i < n; i++) {
    for (let j = 0; j < joints.frames[i].length; j++) {
      const a = joints.frames[i][j];
      const b = joints.frames[i - 1][j];
      maxStep = Math.max(maxStep, Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]));
    }
  }
  const maxSpeed = maxStep * joints.fps;
  const allFinite = episode.observation.every((o) => o.every(Number.isFinite));

  const checks: QualityCheck[] = [
    {
      label: "동작 길이",
      ok: seconds >= MIN_SECONDS,
      detail: `${seconds.toFixed(2)}초 · ${n}장면 (${MIN_SECONDS}초 이상)`,
    },
    { label: "값 이상 없음", ok: allFinite, detail: allFinite ? "모든 값이 숫자예요" : "계산할 수 없는 값이 있어요" },
    {
      label: "몸 크기",
      ok: meanHeight >= BODY_HEIGHT_RANGE[0] && meanHeight <= BODY_HEIGHT_RANGE[1],
      detail: `몸 높이 평균 ${meanHeight.toFixed(2)}m (${BODY_HEIGHT_RANGE[0]}~${BODY_HEIGHT_RANGE[1]}m)`,
    },
    {
      label: "관절 튐 없음",
      ok: maxSpeed <= MAX_JUMP_PER_SEC,
      detail: `가장 빠른 관절 ${maxSpeed.toFixed(1)}m/s (${MAX_JUMP_PER_SEC}m/s 이하)`,
    },
    ds.confidence
      ? {
          label: "추정 신뢰도",
          ok: ds.confidence.mean >= MIN_CONFIDENCE,
          detail: `평균 ${ds.confidence.mean.toFixed(2)} (${MIN_CONFIDENCE} 이상)`,
        }
      : { label: "추정 신뢰도", ok: true, detail: "가상 샘플이라 신뢰도 값이 없어요 (검사 생략)" },
  ];
  return { passed: checks.every((c) => c.ok), checks };
}

// 1)~4)를 한 번에: 관절 벡터 → 로봇 학습 데이터
export function convertForRobot(joints: JointData): RobotDataset {
  const motion = buildMotionDataset(joints);
  const episode = buildEpisode(joints, motion);
  const quality = checkQuality(joints, motion, episode);
  return { format: ROBOT_DATASET_FORMAT, motion, episode, quality };
}

// 저장소에서 읽은 변환 결과가 쓸 수 있는 모양인지 (겉모양만 확인)
export function isRobotDataset(value: unknown): value is RobotDataset {
  if (!value || typeof value !== "object") return false;
  const v = value as Partial<RobotDataset>;
  return (
    v.format === ROBOT_DATASET_FORMAT &&
    !!v.motion &&
    !!v.episode &&
    Array.isArray(v.episode.observation) &&
    !!v.quality &&
    Array.isArray(v.quality.checks)
  );
}
