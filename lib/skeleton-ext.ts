// 확장 뼈대: 표준 관절 33개(MediaPipe)에서 척추·쇄골·손가락 관절을 계산해 80개 관절로 늘린다.
// 33개만으로는 허리가 막대처럼 꺾이고 손이 덩어리로 보여 동작이 부자연스럽다.
//  - 척추 5개(골반·허리 아래·허리 위·가슴·목): 엉덩이 가운데→어깨 가운데를 부드러운 곡선으로 잇는다
//  - 쇄골 2개: 목에서 양 어깨로
//  - 손가락 40개(양손 × 5손가락 × 4마디): 손목·검지·새끼·엄지 위치로 손바닥 방향을 정하고, 쥔 정도(0~1)만큼 마디를 굽힌다
// 주의: 늘어난 47개는 카메라로 잰 값이 아니라 33개에서 계산한 "추정 관절"이다 (내려받기 파일에 derived로 표시).
// 브라우저(3D 보기)·서버(내려받기 파일)·테스트가 같이 쓰는 순수 계산만 둔다.

import type { Vec3 } from "./joints";

export const EXT_FORMAT = "rmd-pose80-derived-v1";
export const EXT_JOINT_COUNT = 80;

const FINGERS = ["엄지", "검지", "중지", "약지", "새끼"] as const;
const SEGMENTS = ["뿌리", "중간", "끝마디", "끝"] as const;

// 확장 관절 34~80번 이름 (1~33번은 표준 관절 이름 그대로)
export const EXT_NAMES: string[] = [
  "골반", "허리 아래", "허리 위", "가슴", "목", "왼쇄골", "오른쇄골",
  ...(["왼", "오른"] as const).flatMap((side) => FINGERS.flatMap((f) => SEGMENTS.map((s) => `${side}${f} ${s}`))),
];

type V = Vec3;
const add = (a: V, b: V): V => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a: V, s: number): V => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const lerp = (a: V, b: V, t: number): V => add(a, mul(sub(b, a), t));
function norm(a: V, fallback: V = [0, 1, 0]): V {
  const l = Math.hypot(a[0], a[1], a[2]);
  return l > 1e-6 ? mul(a, 1 / l) : fallback;
}
// a를 axis 기준으로 angle(라디안)만큼 돌린다 (로드리게스 회전)
function rotate(a: V, axis: V, angle: number): V {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return add(add(mul(a, c), mul(cross(axis, a), s)), mul(axis, dot(axis, a) * (1 - c)));
}
const r3 = (n: number) => Math.round(n * 1000) / 1000;

// 손가락 마디 길이(미터)와 마디마다 굽히는 비율
const FINGER_LEN = [
  [0.035, 0.03, 0.025], // 엄지
  [0.04, 0.025, 0.02],
  [0.045, 0.028, 0.022],
  [0.042, 0.026, 0.02],
  [0.034, 0.02, 0.018],
];
const CURL_SHARE = [0.95, 1.15, 0.8];

function hand(f: V[], wrist: number, pinky: number, index: number, thumb: number, side: 1 | -1, curl: number): V[] {
  const w = f[wrist];
  const tipMid = lerp(f[index], f[pinky], 0.5);
  const forward = norm(sub(tipMid, w), [0, -1, 0]);
  // 손바닥 가로 방향: 검지→새끼. 손바닥이 향하는 쪽: 엄지가 있는 쪽을 손 방향과 직각으로 맞춘다
  const across = norm(sub(f[pinky], f[index]), [side, 0, 0]);
  const toThumb = sub(f[thumb], add(w, mul(forward, 0.04)));
  let palm = norm(sub(toThumb, mul(forward, dot(toThumb, forward))), cross(forward, across));
  if (Math.abs(dot(palm, forward)) > 0.9) palm = norm(cross(forward, across));
  // 손가락이 굽는 축: 손 방향과 손바닥 방향에 모두 직각
  const axis = norm(cross(forward, palm), across);

  // 손바닥 길이만큼 앞쪽에 손가락 뿌리 4개를 검지→새끼 순서로 늘어놓는다
  const knuckleCenter = add(w, mul(forward, 0.085));
  const spread = 0.024;
  const out: V[] = [];
  for (let k = 0; k < 5; k++) {
    let base: V;
    let dir: V;
    if (k === 0) {
      // 엄지: 손목 가까이 손바닥 쪽에서 비스듬히 뻗는다
      base = add(add(w, mul(forward, 0.025)), add(mul(palm, 0.02), mul(across, -0.02)));
      dir = norm(add(add(mul(forward, 0.7), mul(palm, 0.45)), mul(across, -0.35)));
    } else {
      base = add(knuckleCenter, mul(across, (k - 2.5) * spread * 0.8));
      dir = norm(add(forward, mul(across, (k - 2.5) * 0.08)));
    }
    let p = base;
    out.push(p);
    let d = dir;
    for (let s = 0; s < 3; s++) {
      d = norm(rotate(d, k === 0 ? norm(add(axis, mul(forward, 0.4))) : axis, curl * CURL_SHARE[s] * (k === 0 ? 0.7 : 1)));
      p = add(p, mul(d, FINGER_LEN[k][s]));
      out.push(p);
    }
  }
  return out;
}

// 한 장면의 33개 관절 → 80개 관절. curl: [왼손, 오른손] 쥔 정도 (0 = 편 손, 1 = 주먹)
export function extendFrame(f: V[], curl: [number, number] = [0.25, 0.25]): V[] {
  const hipMid = lerp(f[23], f[24], 0.5);
  const shoulderMid = lerp(f[11], f[12], 0.5);
  const side = norm(sub(f[11], f[12]), [1, 0, 0]);
  const spine = sub(shoulderMid, hipMid);
  const up = norm(spine);
  // 몸 앞쪽: 왼쪽 방향 × 위쪽
  const front = norm(cross(side, up), [0, 0, 1]);
  // 척추는 등 쪽으로 살짝 휜 곡선 (2차 베지어 곡선)
  const control = add(lerp(hipMid, shoulderMid, 0.5), mul(front, -0.035));
  const bez = (t: number): V => add(add(mul(hipMid, (1 - t) ** 2), mul(control, 2 * t * (1 - t))), mul(shoulderMid, t * t));
  const pelvis = add(hipMid, mul(up, 0.03));
  const neck = add(shoulderMid, mul(norm(sub(lerp(f[7], f[8], 0.5), shoulderMid), up), 0.08));
  const core: V[] = [pelvis, bez(0.3), bez(0.6), bez(0.88), neck, lerp(shoulderMid, f[11], 0.45), lerp(shoulderMid, f[12], 0.45)];

  const left = hand(f, 15, 17, 19, 21, 1, curl[0]);
  const right = hand(f, 16, 18, 20, 22, -1, curl[1]);
  return [...f, ...core, ...left, ...right].map((p) => [r3(p[0]), r3(p[1]), r3(p[2])] as V);
}

// 확장 관절 번호 (0부터): 3D 보기에서 쓴다
export const EXT = {
  pelvis: 33, spineLow: 34, spineHigh: 35, chest: 36, neck: 37, lClavicle: 38, rClavicle: 39,
  // 손가락 k(0=엄지…4=새끼)의 마디 s(0=뿌리…3=끝)
  finger: (hand: "left" | "right", k: number, s: number) => 40 + (hand === "left" ? 0 : 20) + k * 4 + s,
} as const;
