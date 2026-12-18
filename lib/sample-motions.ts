// 실습용 샘플 동작을 만드는 도구 (PLAN 작업 2). 현장별(가정·공장·병원·공통 동작)로 나눠 38개를 만든다
// 실제 촬영 데이터가 아니라, 간단한 관절 각도 계산으로 만든 가상 데이터다 (PRD 7번: 공개 등급).

import { JOINT_FORMAT, type JointData, type Vec3 } from "./joints";
import type { Site } from "./sites";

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

// 사람다운 작은 움직임을 더한다: 팔꿈치·무릎을 살짝 굽히고, 팔을 몸에서 조금 띄우고, 숨쉬듯 상체가 미세하게 흔들린다.
// 관절을 완전히 펴고 굳은 자세는 로봇·마네킹처럼 부자연스럽게 보이기 때문이다
function naturalize(p: Pose, t: number): Pose {
  const breathe = Math.sin(2 * Math.PI * t);
  const sway = Math.sin(2 * Math.PI * t + 1);
  return {
    ...p,
    lElbow: (p.lElbow ?? 0) + 0.15,
    rElbow: (p.rElbow ?? 0) + 0.15,
    lArmRoll: (p.lArmRoll ?? 0) + 0.07,
    rArmRoll: (p.rArmRoll ?? 0) + 0.07,
    lKnee: (p.lKnee ?? 0) + 0.05,
    rKnee: (p.rKnee ?? 0) + 0.05,
    lHip: (p.lHip ?? 0) + 0.02,
    rHip: (p.rHip ?? 0) + 0.02,
    torsoPitch: (p.torsoPitch ?? 0) + 0.02 + 0.012 * breathe,
    torsoYaw: (p.torsoYaw ?? 0) + 0.025 * sway,
  };
}

// t(0~1)마다 자세를 정하는 함수로 동작 데이터를 만든다
function makeMotion(seconds: number, poseAt: (t: number) => Pose, fps = 30): JointData {
  const count = Math.round(seconds * fps);
  const frames = Array.from({ length: count }, (_, i) => poseToJoints(naturalize(poseAt(i / count), i / count)));
  return { format: JOINT_FORMAT, fps, frames };
}

// 제자리 걸음 다리 움직임 (s는 -1~1 사이 사인 값)
function walkLegs(s: number, amp = 0.4): Pose {
  return {
    lHip: amp * s, rHip: -amp * s,
    lKnee: 1.25 * amp * Math.max(0, -s), rKnee: 1.25 * amp * Math.max(0, s),
  };
}

// 현장별 기본 지원 로봇
const ROBOTS: Record<Site, string[]> = {
  home: ["휴머노이드", "가정용 서비스 로봇"],
  factory: ["휴머노이드", "산업용 양팔 로봇", "물류 로봇"],
  hospital: ["휴머노이드", "돌봄 로봇", "재활 보조 로봇"],
  common: ["휴머노이드", "이족 보행 로봇"],
};

export type SampleMotion = {
  name: string;
  site: Site;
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
      site: "home",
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
      site: "common",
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
      site: "common",
      description: "오른손을 머리 위로 들고 좌우로 흔들어 인사하는 동작 (wave hello)",
      supportedRobots: ["휴머노이드", "양팔 로봇", "서비스 로봇"],
      price: 30000,
      providerName: "이서연",
      joints: makeMotion(2, (t) => ({ rArmRoll: 2.4, rElbow: 0.6 + 0.5 * sin2pi(t * 2) })),
    },
    {
      name: "앉았다 일어서기",
      site: "common",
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
      site: "common",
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
      site: "common",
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
      site: "factory",
      description: "무릎을 굽혀 바닥의 상자를 두 손으로 잡고 허리 높이까지 들어 올리는 동작 (lift a box)",
      supportedRobots: ["휴머노이드", "물류 로봇", "산업용 양팔 로봇"],
      price: 120000,
      providerName: "정다은",
      joints: makeMotion(4, (t) => {
        const d = wave01(t);
        return { lHip: 1.1 * d, rHip: 1.1 * d, lKnee: 1.8 * d, rKnee: 1.8 * d, torsoPitch: 0.7 * d, lArmPitch: 0.5 + 0.7 * d, rArmPitch: 0.5 + 0.7 * d, lElbow: 0.6 * (1 - d), rElbow: 0.6 * (1 - d) };
      }),
    },
    {
      name: "공 차기",
      site: "common",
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
      site: "common",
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
      site: "home",
      description: "오른손을 앞으로 뻗어 손잡이를 잡고 몸을 돌리며 문을 당겨 여는 동작 (open a door)",
      supportedRobots: ["휴머노이드", "가정용 서비스 로봇"],
      price: 60000,
      providerName: "정다은",
      joints: makeMotion(3, (t) => {
        const d = wave01(t);
        return { rArmPitch: 1.3, rElbow: 0.2 + 0.9 * d, torsoYaw: -0.5 * d };
      }),
    },
    // ───────── 가정 ─────────
    {
      name: "식탁 닦기",
      site: "home",
      description: "허리를 살짝 숙이고 오른손으로 식탁 위를 좌우로 문질러 닦는 동작 (wipe the table)",
      supportedRobots: ROBOTS.home,
      price: 60000,
      providerName: "한도윤",
      joints: makeMotion(4, (t) => ({ torsoPitch: 0.45, rArmPitch: 1.0, rElbow: 0.35, rArmRoll: 0.05 + 0.35 * sin2pi(t * 3), lArmPitch: 0.4, lElbow: 0.5 })),
    },
    {
      name: "선반에 그릇 올리기",
      site: "home",
      description: "두 손으로 그릇을 들고 머리 높이 선반까지 올려놓는 동작 (put a bowl on a shelf)",
      supportedRobots: ROBOTS.home,
      price: 70000,
      providerName: "오수아",
      joints: makeMotion(3, (t) => {
        const d = wave01(t);
        return { lArmPitch: 0.7 + 1.6 * d, rArmPitch: 0.7 + 1.6 * d, lElbow: 1.2 - 1.0 * d, rElbow: 1.2 - 1.0 * d };
      }),
    },
    {
      name: "빨래 개기",
      site: "home",
      description: "가슴 앞에서 두 팔을 벌렸다 모으며 옷을 반으로 접어 개는 동작 (fold laundry)",
      supportedRobots: ROBOTS.home,
      price: 80000,
      providerName: "김민지",
      joints: makeMotion(4, (t) => {
        const open = wave01(t * 2);
        return { torsoPitch: 0.25, lArmPitch: 1.0, rArmPitch: 1.0, lArmRoll: 0.7 * open - 0.1, rArmRoll: 0.7 * open - 0.1, lElbow: 0.5, rElbow: 0.5 };
      }),
    },
    {
      name: "물걸레질",
      site: "home",
      description: "두 손으로 밀대 물걸레 자루를 잡고 앞뒤로 밀며 거실 바닥을 닦는 동작 (mop the floor)",
      supportedRobots: ROBOTS.home,
      price: 70000,
      providerName: "한도윤",
      joints: makeMotion(4, (t) => {
        const s = sin2pi(t * 2);
        return { ...walkLegs(s, 0.12), torsoPitch: 0.3 + 0.08 * s, lArmPitch: 0.75 + 0.35 * s, rArmPitch: 0.55 + 0.35 * s, lElbow: 0.7 - 0.25 * s, rElbow: 0.9 - 0.25 * s, lArmRoll: -0.1, rArmRoll: -0.15 };
      }),
    },
    {
      name: "설거지하기",
      site: "home",
      description: "싱크대 앞에서 왼손으로 접시를 들고 오른손 수세미로 문질러 닦는 동작 (wash dishes)",
      supportedRobots: ROBOTS.home,
      price: 90000,
      providerName: "김민지",
      joints: makeMotion(4, (t) => {
        const s = sin2pi(t * 4);
        return { torsoPitch: 0.22, lArmPitch: 0.75, lElbow: 1.15, lArmRoll: -0.1, rArmPitch: 0.85 + 0.12 * s, rElbow: 1.05 - 0.15 * s, rArmRoll: -0.2 + 0.18 * Math.cos(4 * Math.PI * t) };
      }),
    },
    {
      name: "청소기 밀기",
      site: "home",
      description: "오른손으로 청소기 손잡이를 잡고 걸으며 앞뒤로 밀고 당기는 동작 (vacuum)",
      supportedRobots: ROBOTS.home,
      price: 60000,
      providerName: "오수아",
      joints: makeMotion(4, (t) => {
        const s = sin2pi(t * 2);
        return { ...walkLegs(s, 0.25), torsoPitch: 0.2, rArmPitch: 0.7 + 0.4 * s, rElbow: 0.6 - 0.4 * s, lArmPitch: -0.2 * s };
      }),
    },
    {
      name: "냉장고에서 물건 꺼내기",
      site: "home",
      description: "몸을 살짝 숙이고 돌려 냉장고 안쪽으로 손을 뻗어 물건을 꺼내는 동작 (take from the fridge)",
      supportedRobots: ROBOTS.home,
      price: 65000,
      providerName: "이서연",
      joints: makeMotion(3, (t) => {
        const d = wave01(t);
        return { lHip: 0.3 * d, rHip: 0.3 * d, lKnee: 0.5 * d, rKnee: 0.5 * d, torsoPitch: 0.4 * d, torsoYaw: 0.3 * d, rArmPitch: 0.5 + 0.9 * d, rElbow: 1.0 - 0.8 * d };
      }),
    },
    {
      name: "화분에 물 주기",
      site: "home",
      description: "물뿌리개를 든 오른손을 앞으로 내밀어 기울이며 화분에 물을 주는 동작 (water a plant)",
      supportedRobots: ROBOTS.home,
      price: 50000,
      providerName: "최유진",
      joints: makeMotion(3, (t) => {
        const d = wave01(t);
        return { torsoPitch: 0.35 * d, rArmPitch: 0.6 + 0.5 * d, rElbow: 0.9 - 0.5 * d, rArmRoll: 0.2 * d };
      }),
    },
    {
      name: "이불 펴기",
      site: "home",
      description: "두 손으로 이불 끝을 잡고 위아래로 털어 펴는 동작 (spread a blanket)",
      supportedRobots: ROBOTS.home,
      price: 60000,
      providerName: "정다은",
      joints: makeMotion(3, (t) => {
        const d = wave01(t * 2);
        return { lArmPitch: 0.6 + 1.0 * d, rArmPitch: 0.6 + 1.0 * d, lElbow: 0.4, rElbow: 0.4, torsoPitch: 0.15 };
      }),
    },

    // ───────── 공장 ─────────
    {
      name: "나사 조이기",
      site: "factory",
      description: "왼손으로 부품을 잡고 오른손 드라이버로 나사를 돌려 조이는 동작 (tighten a screw)",
      supportedRobots: ROBOTS.factory,
      price: 110000,
      providerName: "정다은",
      joints: makeMotion(3, (t) => ({ torsoPitch: 0.3, lArmPitch: 1.1, lElbow: 0.9, rArmPitch: 1.2, rElbow: 1.0, rArmRoll: 0.1 + 0.12 * sin2pi(t * 6) })),
    },
    {
      name: "레버 당기기",
      site: "factory",
      description: "오른손으로 앞의 레버를 잡고 몸 쪽으로 힘껏 당기는 동작 (pull a lever)",
      supportedRobots: ROBOTS.factory,
      price: 90000,
      providerName: "한도윤",
      joints: makeMotion(2, (t) => {
        const d = wave01(t);
        return { rArmPitch: 1.5 - 0.8 * d, rElbow: 0.1 + 1.2 * d, torsoPitch: 0.2 - 0.25 * d, lArmPitch: 0.2 };
      }),
    },
    {
      name: "컨베이어 물건 옮기기",
      site: "factory",
      description: "왼쪽 컨베이어의 물건을 두 손으로 집어 몸을 돌려 오른쪽으로 옮기는 동작 (transfer between conveyors)",
      supportedRobots: ROBOTS.factory,
      price: 130000,
      providerName: "박준호",
      joints: makeMotion(4, (t) => {
        const y = Math.cos(2 * Math.PI * t);
        return { torsoYaw: 0.7 * y, torsoPitch: 0.25, lArmPitch: 1.0, rArmPitch: 1.0, lElbow: 0.7, rElbow: 0.7, lKnee: 0.15, rKnee: 0.15, lHip: 0.1, rHip: 0.1 };
      }),
    },
    {
      name: "망치질",
      site: "factory",
      description: "왼손으로 못을 잡고 오른손 망치를 들어 올렸다 내리치는 동작 (hammering)",
      supportedRobots: ROBOTS.factory,
      price: 90000,
      providerName: "오수아",
      joints: makeMotion(2, (t) => {
        const s = sin2pi(t * 2);
        return { torsoPitch: 0.3, lArmPitch: 0.9, lElbow: 0.8, rArmPitch: 1.1 + 0.8 * s, rElbow: 0.9 + 0.6 * s };
      }),
    },
    {
      name: "카트 밀기",
      site: "factory",
      description: "두 손으로 운반 카트 손잡이를 잡고 상체를 기울여 밀며 걷는 동작 (push a cart)",
      supportedRobots: ROBOTS.factory,
      price: 100000,
      providerName: "박준호",
      joints: makeMotion(4, (t) => ({ ...walkLegs(sin2pi(t * 2), 0.35), torsoPitch: 0.3, lArmPitch: 1.2, rArmPitch: 1.2, lElbow: 0.5, rElbow: 0.5 })),
    },
    {
      name: "선반에서 부품 꺼내기",
      site: "factory",
      description: "높은 부품 선반으로 오른손을 뻗어 부품 상자를 꺼내 내리는 동작 (pick parts from a rack)",
      supportedRobots: ROBOTS.factory,
      price: 110000,
      providerName: "김민지",
      joints: makeMotion(3, (t) => {
        const d = wave01(t);
        return { torsoYaw: 0.3 * d, rArmPitch: 0.6 + 1.6 * d, rElbow: 0.8 - 0.6 * d, lArmPitch: 0.3 + 0.8 * d, lElbow: 0.6 };
      }),
    },
    {
      name: "버튼 누르기",
      site: "factory",
      description: "제어판의 버튼을 오른손 검지로 두 번 눌러 기계를 켜는 동작 (press a button)",
      supportedRobots: ROBOTS.factory,
      price: 50000,
      providerName: "이서연",
      joints: makeMotion(2, (t) => {
        const d = wave01(t * 2);
        return { rArmPitch: 1.3, rElbow: 1.1 - 0.9 * d, torsoPitch: 0.1 * d };
      }),
    },
    {
      name: "포장 테이프 붙이기",
      site: "factory",
      description: "상자 위로 허리를 숙이고 테이프를 왼쪽에서 오른쪽으로 길게 붙이는 동작 (tape a box)",
      supportedRobots: ROBOTS.factory,
      price: 80000,
      providerName: "최유진",
      joints: makeMotion(3, (t) => {
        const d = wave01(t);
        return { torsoPitch: 0.6, torsoYaw: 0.4 - 0.8 * d, rArmPitch: 1.1, rElbow: 0.4, lArmPitch: 0.9, lElbow: 0.6 };
      }),
    },

    // ───────── 병원 ─────────
    {
      name: "환자 부축하기",
      site: "hospital",
      description: "왼팔로 환자의 등을 감싸고 오른손으로 팔을 받치며 천천히 함께 걷는 동작 (support a patient)",
      supportedRobots: ROBOTS.hospital,
      price: 140000,
      providerName: "이서연",
      joints: makeMotion(4, (t) => ({ ...walkLegs(sin2pi(t * 2), 0.2), lArmRoll: 0.9, lElbow: 1.2, rArmPitch: 0.9, rElbow: 0.8, torsoYaw: 0.15 })),
    },
    {
      name: "휠체어 밀기",
      site: "hospital",
      description: "두 손으로 휠체어 손잡이를 잡고 천천히 밀며 걷는 동작 (push a wheelchair)",
      supportedRobots: ROBOTS.hospital,
      price: 120000,
      providerName: "한도윤",
      joints: makeMotion(4, (t) => ({ ...walkLegs(sin2pi(t * 2), 0.25), torsoPitch: 0.15, lArmPitch: 1.0, rArmPitch: 1.0, lElbow: 0.8, rElbow: 0.8 })),
    },
    {
      name: "침대 시트 정리하기",
      site: "hospital",
      description: "침대 위로 허리를 숙이고 두 손으로 시트를 바깥쪽으로 쓸어 펴는 동작 (smooth bed sheets)",
      supportedRobots: ROBOTS.hospital,
      price: 90000,
      providerName: "정다은",
      joints: makeMotion(4, (t) => {
        const open = wave01(t * 2);
        return { torsoPitch: 0.7, lArmPitch: 1.3, rArmPitch: 1.3, lArmRoll: 0.6 * open, rArmRoll: 0.6 * open, lElbow: 0.3, rElbow: 0.3 };
      }),
    },
    {
      name: "약 건네기",
      site: "hospital",
      description: "약 컵을 든 오른손을 환자 쪽으로 천천히 내밀어 건네는 동작 (hand over medicine)",
      supportedRobots: ROBOTS.hospital,
      price: 70000,
      providerName: "오수아",
      joints: makeMotion(3, (t) => {
        const d = wave01(t);
        return { torsoPitch: 0.2 * d, rArmPitch: 0.3 + 1.1 * d, rElbow: 1.3 - 1.1 * d };
      }),
    },
    {
      name: "재활 팔 들기 운동",
      site: "hospital",
      description: "두 팔을 옆으로 천천히 어깨 위까지 들어 올렸다 내리는 재활 운동 동작 (lateral arm raise)",
      supportedRobots: ROBOTS.hospital,
      price: 80000,
      providerName: "김민지",
      joints: makeMotion(4, (t) => {
        const d = wave01(t * 2);
        return { lArmRoll: 0.1 + 1.5 * d, rArmRoll: 0.1 + 1.5 * d, lElbow: 0.1, rElbow: 0.1 };
      }),
    },
    {
      name: "손 소독하기",
      site: "hospital",
      description: "가슴 앞에서 두 손을 모아 비비며 손 소독제를 문지르는 동작 (sanitize hands)",
      supportedRobots: ROBOTS.hospital,
      price: 50000,
      providerName: "최유진",
      joints: makeMotion(3, (t) => {
        const s = sin2pi(t * 4);
        return { lArmPitch: 0.9 + 0.1 * s, rArmPitch: 0.9 - 0.1 * s, lElbow: 1.3, rElbow: 1.3, lArmRoll: -0.25, rArmRoll: -0.25 };
      }),
    },
    {
      name: "체온 재기",
      site: "hospital",
      description: "체온계를 든 오른손을 상대의 이마 높이로 들어 잠시 멈췄다 내리는 동작 (take a temperature)",
      supportedRobots: ROBOTS.hospital,
      price: 60000,
      providerName: "박준호",
      joints: makeMotion(3, (t) => {
        const d = wave01(t);
        return { torsoPitch: 0.15 * d, rArmPitch: 0.3 + 1.3 * d, rElbow: 1.0 - 0.3 * d };
      }),
    },
    {
      name: "환자 일으키기",
      site: "hospital",
      description: "무릎을 굽혀 두 팔로 앉은 환자를 받친 뒤 함께 일어서는 동작 (help a patient stand)",
      supportedRobots: ROBOTS.hospital,
      price: 150000,
      providerName: "이서연",
      joints: makeMotion(4, (t) => {
        const d = wave01(t);
        return { lHip: 0.9 * d, rHip: 0.9 * d, lKnee: 1.4 * d, rKnee: 1.4 * d, torsoPitch: 0.5 * d, lArmPitch: 1.3, rArmPitch: 1.3, lElbow: 0.7, rElbow: 0.7 };
      }),
    },

    // ───────── 공통 동작 ─────────
    {
      name: "한 발 서기 균형",
      site: "common",
      description: "두 팔을 옆으로 벌리고 왼발을 들어 한 발로 균형을 잡는 동작 (single-leg balance)",
      supportedRobots: ROBOTS.common,
      price: 90000,
      providerName: "최유진",
      joints: makeMotion(4, (t) => {
        const d = wave01(t);
        return { lHip: 0.9 * d, lKnee: 1.3 * d, lArmRoll: 1.3 * d, rArmRoll: 1.3 * d };
      }),
    },
    {
      name: "팔 벌려 뛰기",
      site: "common",
      description: "두 팔을 머리 위로 크게 벌리며 가볍게 뛰는 준비 운동 동작 (jumping jacks)",
      supportedRobots: ROBOTS.common,
      price: 70000,
      providerName: "한도윤",
      joints: makeMotion(2, (t) => {
        const d = wave01(t * 2);
        return { lift: 0.08 * Math.abs(sin2pi(t * 2)), lArmRoll: 0.2 + 2.4 * d, rArmRoll: 0.2 + 2.4 * d, lKnee: 0.2 * (1 - d), rKnee: 0.2 * (1 - d) };
      }),
    },
    {
      name: "제자리 높이 걷기",
      site: "common",
      description: "계단을 오르듯 무릎을 높이 번갈아 들어 올리며 제자리에서 걷는 동작 (high knees)",
      supportedRobots: ROBOTS.common,
      price: 80000,
      providerName: "오수아",
      joints: makeMotion(3, (t) => {
        const s = sin2pi(t * 2);
        return {
          lHip: 1.0 * Math.max(0, s), rHip: 1.0 * Math.max(0, -s),
          lKnee: 1.3 * Math.max(0, s), rKnee: 1.3 * Math.max(0, -s),
          lArmPitch: -0.5 * s, rArmPitch: 0.5 * s, lElbow: 1.2, rElbow: 1.2,
        };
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
  "식탁 닦기": 2,
  "빨래 개기": 3,
  "물걸레질": 1,
  "설거지하기": 3,
  "나사 조이기": 4,
  "컨베이어 물건 옮기기": 3,
  "카트 밀기": 1,
  "포장 테이프 붙이기": 2,
  "환자 부축하기": 2,
  "휠체어 밀기": 3,
  "환자 일으키기": 1,
  "재활 팔 들기 운동": 2,
  "팔 벌려 뛰기": 1,
};
