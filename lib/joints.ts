// 정형화된 동작 데이터의 표준 형식 (PLAN 세부 단계: "장면별 33개 관절 좌표" JSON 하나)
// 샘플 데이터, 3D 미리보기, 내려받기 파일이 모두 이 형식을 쓴다.
//
// 좌표 기준: 단위는 미터, x는 사람의 왼쪽(+), y는 위(+), z는 앞(+), 바닥 높이가 y = 0.
// 관절 번호는 MediaPipe Pose의 33개 관절 순서를 그대로 따른다.

export const JOINT_FORMAT = "rmd-pose33-v1";

export type Vec3 = [number, number, number];

export type JointData = {
  format: typeof JOINT_FORMAT;
  fps: number; // 1초에 몇 장면인지
  frames: Vec3[][]; // 장면마다 33개 관절 좌표
  confidence?: number[][]; // 장면마다 33개 관절의 추정 신뢰도(0~1). 실제 영상을 정형화한 데이터에만 있다
};

export const JOINT_COUNT = 33;

// 관절 이름 (MediaPipe Pose 순서)
export const JOINT_NAMES = [
  "코", "왼눈 안쪽", "왼눈", "왼눈 바깥쪽", "오른눈 안쪽", "오른눈", "오른눈 바깥쪽",
  "왼귀", "오른귀", "입 왼쪽", "입 오른쪽",
  "왼어깨", "오른어깨", "왼팔꿈치", "오른팔꿈치", "왼손목", "오른손목",
  "왼새끼손가락", "오른새끼손가락", "왼검지", "오른검지", "왼엄지", "오른엄지",
  "왼엉덩이", "오른엉덩이", "왼무릎", "오른무릎", "왼발목", "오른발목",
  "왼발뒤꿈치", "오른발뒤꿈치", "왼발끝", "오른발끝",
] as const;

// 3D로 그릴 때 선으로 잇는 관절 쌍 (MediaPipe Pose 연결 구조)
export const JOINT_CONNECTIONS: [number, number][] = [
  [0, 1], [1, 2], [2, 3], [3, 7], [0, 4], [4, 5], [5, 6], [6, 8], [9, 10],
  [11, 12], [11, 13], [13, 15], [15, 17], [15, 19], [15, 21], [17, 19],
  [12, 14], [14, 16], [16, 18], [16, 20], [16, 22], [18, 20],
  [11, 23], [12, 24], [23, 24],
  [23, 25], [25, 27], [27, 29], [29, 31], [27, 31],
  [24, 26], [26, 28], [28, 30], [30, 32], [28, 32],
];

// 받은 값이 표준 형식에 맞는지 검사한다 (잘못된 데이터를 그리거나 내려보내지 않기 위해)
export function isJointData(value: unknown): value is JointData {
  if (!value || typeof value !== "object") return false;
  const v = value as Partial<JointData>;
  if (v.format !== JOINT_FORMAT || typeof v.fps !== "number" || v.fps <= 0) return false;
  if (!Array.isArray(v.frames) || v.frames.length === 0) return false;
  if (v.confidence !== undefined) {
    const c = v.confidence;
    if (!Array.isArray(c) || c.length !== v.frames.length) return false;
    const ok = c.every(
      (row) =>
        Array.isArray(row) &&
        row.length === JOINT_COUNT &&
        row.every((n) => typeof n === "number" && Number.isFinite(n) && n >= 0 && n <= 1),
    );
    if (!ok) return false;
  }
  return v.frames.every(
    (frame) =>
      Array.isArray(frame) &&
      frame.length === JOINT_COUNT &&
      frame.every(
        (p) => Array.isArray(p) && p.length === 3 && p.every((n) => typeof n === "number" && Number.isFinite(n)),
      ),
  );
}
