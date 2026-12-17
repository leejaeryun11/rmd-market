// 실습용 샘플 동작 10개를 만드는 도구 (PLAN 작업 2)
// 실제 촬영 데이터가 아니라, 간단한 관절 각도 계산으로 만든 가상 데이터다 (PRD 7번: 공개 등급).

import { JOINT_FORMAT, type JointData, type Vec3 } from "./joints";

// 한 장면의 자세를 정하는 관절 각도 (단위: 라디안)
type Pose = {
  lift?: number; // 몸 전체를 위로 띄우는 높이(미터). 점프에 쓴다
  torsoPitch?: number; // 허리를 앞으로 숙이는 각도
  torsoYaw?: number; // 몸통을 왼쪽으로 돌리는 각도
  lArmPitch?: number; // 왼팔을 앞으로 드는 각도
  lArmRoll?: number; // 왼팔을 옆으로 드는 각도
  lElbow?: number; // 왼팔꿈치를 굽히는 각도
  rArmPitch?: number;
  rArmRoll?: number;
  rElbow?: number;
  lHip?: number; // 왼다리를 앞으로 드는 각도
  lKnee?: number; // 왼무릎을 굽히는 각도
  rHip?: number;
  rKnee?: number;
};

// 몸 치수 (미터)
const THIGH = 0.45;
const SHIN = 0.45;
const ANKLE_HEIGHT = 0.07;
const UPPER_ARM = 0.3;
const FOREARM = 0.27;
const HAND = 0.08;
const SPINE = 0.5;

const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const scale = (a: Vec3, s: number): Vec3 => [a[0] * s, a[1] * s, a[2] * s];

// x축 기준 회전: 양수면 위쪽 방향이 앞(+z)으로 기운다
function rotX([x, y, z]: Vec3, a: number): Vec3 {
  return [x, y * Math.cos(a) - z * Math.sin(a), y * Math.sin(a) + z * Math.cos(a)];
}
// z축 기준 회전: 양수면 아래쪽 방향이 왼쪽(+x)으로 벌어진다
function rotZ([x, y, z]: Vec3, a: number): Vec3 {
  return [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a), z];
}
// y축 기준 회전: 양수면 앞쪽 방향이 왼쪽으로 돈다
function rotY([x, y, z]: Vec3, a: number): Vec3 {
  return [x * Math.cos(a) + z * Math.sin(a), y, -x * Math.sin(a) + z * Math.cos(a)];
}

const DOWN: Vec3 = [0, -1, 0];

// 다리 하나의 관절 위치 (엉덩이 기준 상대 위치)
function leg(hip: number, knee: number) {
  const thighDir = rotX(DOWN, -hip);
  const shinDir = rotX(DOWN, -(hip - knee));
  const kneePos = scale(thighDir, THIGH);
  const ankle = add(kneePos, scale(shinDir, SHIN));
  return { knee: kneePos, ankle, height: -ankle[1] + ANKLE_HEIGHT };
}

// 자세(관절 각도)를 33개 관절 좌표로 바꾼다
export function poseToJoints(p: Pose): Vec3[] {
  const left = leg(p.lHip ?? 0, p.lKnee ?? 0);
  const right = leg(p.rHip ?? 0, p.rKnee ?? 0);
  // 더 긴 다리가 바닥에 닿도록 엉덩이 높이를 정한다
  const hipY = Math.max(left.height, right.height) + (p.lift ?? 0);
  const hipCenter: Vec3 = [0, hipY, 0];

  const pitch = p.torsoPitch ?? 0;
  const yaw = p.torsoYaw ?? 0;
  // 몸통에 붙은 부분은 허리 숙임과 몸통 돌림을 함께 적용한다
  const torso = (v: Vec3): Vec3 => rotY(rotX(v, pitch), yaw);

  const shoulderCenter = add(hipCenter, torso([0, SPINE, 0]));
  const lShoulder = add(shoulderCenter, torso([0.18, 0, 0]));
  const rShoulder = add(shoulderCenter, torso([-0.18, 0, 0]));

  function arm(shoulder: Vec3, side: 1 | -1, armPitch: number, roll: number, elbow: number) {
    const upper = torso(rotX(rotZ(DOWN, side * roll), -armPitch));
    const fore = torso(rotX(rotZ(DOWN, side * roll), -(armPitch + elbow)));
    const elbowPos = add(shoulder, scale(upper, UPPER_ARM));
    const wrist = add(elbowPos, scale(fore, FOREARM));
    const handTip = add(wrist, scale(fore, HAND));
    const sideOff = torso([side * 0.02, 0, 0]);
    return {
      elbow: elbowPos,
      wrist,
      pinky: add(handTip, sideOff),
      index: add(handTip, scale(sideOff, -1)),
      thumb: add(wrist, add(scale(fore, HAND * 0.5), torso([0, 0, 0.03]))),
    };
  }

  const la = arm(lShoulder, 1, p.lArmPitch ?? 0, p.lArmRoll ?? 0, p.lElbow ?? 0);
  const ra = arm(rShoulder, -1, p.rArmPitch ?? 0, p.rArmRoll ?? 0, p.rElbow ?? 0);

  // 머리: 어깨 중심 위쪽
  const head = (v: Vec3) => add(shoulderCenter, torso(v));
  const nose = head([0, 0.22, 0.1]);

  const lHip = add(hipCenter, rotY([0.1, 0, 0], yaw * 0.3));
  const rHip = add(hipCenter, rotY([-0.1, 0, 0], yaw * 0.3));
  const lAnkle = add(lHip, left.ankle);
  const rAnkle = add(rHip, right.ankle);
  const foot = (ankle: Vec3, hip: number, knee: number) => {
    // 발은 정강이 방향에 맞춰 살짝 기울인다
    const tilt = Math.max(0, hip - knee) * 0.5;
    return {
      heel: add(ankle, rotX([0, -ANKLE_HEIGHT, -0.05], -tilt)),
      toe: add(ankle, rotX([0, -ANKLE_HEIGHT, 0.15], -tilt)),
    };
  };
  const lf = foot(lAnkle, p.lHip ?? 0, p.lKnee ?? 0);
  const rf = foot(rAnkle, p.rHip ?? 0, p.rKnee ?? 0);

  return [
    nose,
    head([0.03, 0.25, 0.08]), head([0.05, 0.25, 0.07]), head([0.07, 0.25, 0.06]),
    head([-0.03, 0.25, 0.08]), head([-0.05, 0.25, 0.07]), head([-0.07, 0.25, 0.06]),
    head([0.09, 0.23, 0]), head([-0.09, 0.23, 0]),
    head([0.03, 0.18, 0.09]), head([-0.03, 0.18, 0.09]),
    lShoulder, rShoulder, la.elbow, ra.elbow, la.wrist, ra.wrist,
    la.pinky, ra.pinky, la.index, ra.index, la.thumb, ra.thumb,
    lHip, rHip,
    add(lHip, left.knee), add(rHip, right.knee), lAnkle, rAnkle,
    lf.heel, rf.heel, lf.toe, rf.toe,
  ].map((v) => v.map((n) => Math.round(n * 1000) / 1000) as Vec3);
}

// 0~1 사이를 부드럽게 오가는 값 (0 → 1 → 0)
const wave01 = (t: number) => (1 - Math.cos(2 * Math.PI * t)) / 2;
const sin2pi = (t: number) => Math.sin(2 * Math.PI * t);

// t(0~1)마다 자세를 정하는 함수로 동작 데이터를 만든다
function makeMotion(seconds: number, poseAt: (t: number) => Pose, fps = 30): JointData {
  const count = Math.round(seconds * fps);
  const frames = Array.from({ length: count }, (_, i) => poseToJoints(poseAt(i / count)));
  return { format: JOINT_FORMAT, fps, frames };
}

export type SampleMotion = {
  name: string;
  description: string;
  supportedRobots: string[];
  price: number;
  providerName: string;
  joints: JointData;
};

export function buildSampleMotions(): SampleMotion[] {
  return [
    {
      name: "컵 집기",
      description: "테이블 위의 컵을 오른손으로 집어 가슴 높이까지 들어 올리는 동작 (pick up a cup)",
      supportedRobots: ["휴머노이드", "양팔 로봇"],
      price: 50000,
      providerName: "김민지",
      joints: makeMotion(3, (t) => {
        const reach = wave01(t);
        return { torsoPitch: 0.35 * reach, rArmPitch: 0.6 + 0.5 * reach, rElbow: 0.9 - 0.7 * reach };
      }),
    },
    {
      name: "걷기",
      description: "제자리에서 팔다리를 번갈아 흔들며 자연스럽게 걷는 동작 (walk)",
      supportedRobots: ["휴머노이드", "이족 보행 로봇"],
      price: 80000,
      providerName: "박준호",
      joints: makeMotion(2, (t) => {
        const s = sin2pi(t);
        return {
          lHip: 0.4 * s, rHip: -0.4 * s,
          lKnee: 0.5 * Math.max(0, -s), rKnee: 0.5 * Math.max(0, s),
          lArmPitch: -0.35 * s, rArmPitch: 0.35 * s, lElbow: 0.3, rElbow: 0.3,
        };
      }),
    },
    {
      name: "손 흔들기",
      description: "오른손을 머리 위로 들고 좌우로 흔들어 인사하는 동작 (wave hello)",
      supportedRobots: ["휴머노이드", "양팔 로봇", "서비스 로봇"],
      price: 30000,
      providerName: "이서연",
      joints: makeMotion(2, (t) => ({ rArmRoll: 2.4, rElbow: 0.6 + 0.5 * sin2pi(t * 2) })),
    },
    {
      name: "앉았다 일어서기",
      description: "팔을 앞으로 뻗으며 무릎을 굽혀 앉았다가 다시 일어서는 스쿼트 동작 (squat)",
      supportedRobots: ["휴머노이드", "이족 보행 로봇"],
      price: 70000,
      providerName: "박준호",
      joints: makeMotion(3, (t) => {
        const d = wave01(t);
        return { lHip: 1.2 * d, rHip: 1.2 * d, lKnee: 2.1 * d, rKnee: 2.1 * d, torsoPitch: 0.4 * d, lArmPitch: 1.5 * d, rArmPitch: 1.5 * d };
      }),
    },
    {
      name: "박수 치기",
      description: "가슴 앞에서 두 손을 모아 박수를 치는 동작 (clap hands)",
      supportedRobots: ["휴머노이드", "양팔 로봇"],
      price: 30000,
      providerName: "최유진",
      joints: makeMotion(2, (t) => {
        const open = wave01(t * 3);
        return { lArmPitch: 1.1, rArmPitch: 1.1, lArmRoll: -0.25 + 0.5 * open, rArmRoll: -0.25 + 0.5 * open, lElbow: 0.6, rElbow: 0.6 };
      }),
    },
    {
      name: "허리 숙여 인사하기",
      description: "두 손을 모으고 허리를 앞으로 숙였다가 펴는 정중한 인사 동작 (bow)",
      supportedRobots: ["휴머노이드", "서비스 로봇"],
      price: 40000,
      providerName: "이서연",
      joints: makeMotion(3, (t) => {
        const d = wave01(t);
        return { torsoPitch: 0.8 * d, lArmPitch: 0.2, rArmPitch: 0.2, lArmRoll: -0.15, rArmRoll: -0.15 };
      }),
    },
    {
      name: "상자 들어 올리기",
      description: "무릎을 굽혀 바닥의 상자를 두 손으로 잡고 허리 높이까지 들어 올리는 동작 (lift a box)",
      supportedRobots: ["휴머노이드", "물류 로봇"],
      price: 120000,
      providerName: "정다은",
      joints: makeMotion(4, (t) => {
        const d = wave01(t);
        return { lHip: 1.1 * d, rHip: 1.1 * d, lKnee: 1.8 * d, rKnee: 1.8 * d, torsoPitch: 0.7 * d, lArmPitch: 0.5 + 0.7 * d, rArmPitch: 0.5 + 0.7 * d, lElbow: 0.6 * (1 - d), rElbow: 0.6 * (1 - d) };
      }),
    },
    {
      name: "공 차기",
      description: "오른발을 뒤로 뺐다가 앞으로 힘차게 차는 동작 (kick a ball)",
      supportedRobots: ["휴머노이드", "이족 보행 로봇"],
      price: 90000,
      providerName: "최유진",
      joints: makeMotion(2, (t) => {
        const s = sin2pi(t);
        return { rHip: 0.45 + 0.75 * s, rKnee: 0.9 * Math.max(0, -s) + 0.1, lArmRoll: 0.4, rArmRoll: 0.4, lArmPitch: 0.3 * s };
      }),
    },
    {
      name: "제자리 점프",
      description: "무릎을 굽혔다가 두 팔을 휘두르며 제자리에서 뛰어오르는 동작 (jump)",
      supportedRobots: ["휴머노이드"],
      price: 150000,
      providerName: "김민지",
      joints: makeMotion(2, (t) => {
        const crouch = t < 0.4 ? wave01(t / 0.8) : 0;
        const air = t >= 0.4 && t < 0.8 ? Math.sin(((t - 0.4) / 0.4) * Math.PI) : 0;
        return {
          lift: 0.35 * air,
          lHip: 0.9 * crouch, rHip: 0.9 * crouch, lKnee: 1.5 * crouch, rKnee: 1.5 * crouch,
          torsoPitch: 0.3 * crouch,
          lArmPitch: -0.6 * crouch + 2.6 * air, rArmPitch: -0.6 * crouch + 2.6 * air,
        };
      }),
    },
    {
      name: "문 열기",
      description: "오른손을 앞으로 뻗어 손잡이를 잡고 몸을 돌리며 문을 당겨 여는 동작 (open a door)",
      supportedRobots: ["휴머노이드", "서비스 로봇"],
      price: 60000,
      providerName: "정다은",
      joints: makeMotion(3, (t) => {
        const d = wave01(t);
        return { rArmPitch: 1.3, rElbow: 0.2 + 0.9 * d, torsoYaw: -0.5 * d };
      }),
    },
  ];
}

// 샘플 판매 기록 (PRD 6번: 수익 내역은 샘플 판매 기록으로 계산한다)
// 동작 이름별로 몇 번 팔렸는지
export const SAMPLE_SALES: Record<string, number> = {
  "컵 집기": 4,
  "걷기": 3,
  "손 흔들기": 2,
  "앉았다 일어서기": 1,
  "상자 들어 올리기": 2,
  "제자리 점프": 1,
};
