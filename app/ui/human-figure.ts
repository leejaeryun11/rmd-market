// 3D 미리보기의 가상 사람 형상: 확장 뼈대 80개 관절(lib/skeleton-ext.ts)을 따라
// 휘는 척추, 쇄골, 손바닥, 손가락 마디까지 입체로 그린다. 밝은 마네킹 느낌의 매끈한 재질.
// 원본 영상 없이도 어떤 동작인지 자연스럽게 알아볼 수 있게 한다 (PRD 7번).
// 브라우저 화면 전용 코드 (three.js)

import * as THREE from "three";
import type { Vec3 } from "@/lib/joints";
import { EXT } from "@/lib/skeleton-ext";

const J = {
  lEar: 7, rEar: 8,
  lShoulder: 11, rShoulder: 12, lElbow: 13, rElbow: 14, lWrist: 15, rWrist: 16,
  lHip: 23, rHip: 24, lKnee: 25, rKnee: 26, lAnkle: 27, rAnkle: 28,
  lHeel: 29, rHeel: 30, lToe: 31, rToe: 32,
} as const;

type Seg = { a: number; b: number; r1: number; r2: number };

// 몸통·팔다리 마디 (a 쪽 두께 r1 → b 쪽 두께 r2, 미터)
const BODY: Seg[] = [
  { a: EXT.pelvis, b: EXT.spineLow, r1: 0.12, r2: 0.11 },
  { a: EXT.spineLow, b: EXT.spineHigh, r1: 0.11, r2: 0.115 },
  { a: EXT.spineHigh, b: EXT.chest, r1: 0.115, r2: 0.125 },
  { a: EXT.chest, b: EXT.neck, r1: 0.1, r2: 0.05 },
  { a: EXT.lClavicle, b: J.lShoulder, r1: 0.05, r2: 0.055 },
  { a: EXT.rClavicle, b: J.rShoulder, r1: 0.05, r2: 0.055 },
  { a: J.lShoulder, b: J.lElbow, r1: 0.05, r2: 0.04 },
  { a: J.rShoulder, b: J.rElbow, r1: 0.05, r2: 0.04 },
  { a: J.lElbow, b: J.lWrist, r1: 0.04, r2: 0.028 },
  { a: J.rElbow, b: J.rWrist, r1: 0.04, r2: 0.028 },
  { a: J.lHip, b: J.lKnee, r1: 0.08, r2: 0.055 },
  { a: J.rHip, b: J.rKnee, r1: 0.08, r2: 0.055 },
  { a: J.lKnee, b: J.lAnkle, r1: 0.055, r2: 0.036 },
  { a: J.rKnee, b: J.rAnkle, r1: 0.055, r2: 0.036 },
  { a: J.lHeel, b: J.lToe, r1: 0.035, r2: 0.03 },
  { a: J.rHeel, b: J.rToe, r1: 0.035, r2: 0.03 },
];

// 관절 공 (이음매가 끊겨 보이지 않게)
const BALLS: [number, number][] = [
  [J.lShoulder, 0.055], [J.rShoulder, 0.055], [J.lElbow, 0.041], [J.rElbow, 0.041],
  [J.lWrist, 0.029], [J.rWrist, 0.029], [J.lKnee, 0.056], [J.rKnee, 0.056],
  [J.lAnkle, 0.037], [J.rAnkle, 0.037], [J.lHip, 0.08], [J.rHip, 0.08],
  [EXT.spineLow, 0.11], [EXT.spineHigh, 0.115], [EXT.chest, 0.12], [EXT.neck, 0.05],
];

// 손가락: 손마다 5개 × 3마디
const FINGER_SEGS: Seg[] = (["left", "right"] as const).flatMap((hand) =>
  [0, 1, 2, 3, 4].flatMap((k) =>
    [0, 1, 2].map((s) => ({
      a: EXT.finger(hand, k, s),
      b: EXT.finger(hand, k, s + 1),
      r1: (k === 0 ? 0.011 : 0.0095) * (1 - s * 0.12),
      r2: (k === 0 ? 0.01 : 0.0085) * (1 - s * 0.15),
    })),
  ),
);

const UP = new THREE.Vector3(0, 1, 0);

export type HumanFigure = {
  object: THREE.Group;
  update: (frame: Vec3[]) => void;
  dispose: () => void;
};

export function createHumanFigure(): HumanFigure {
  const group = new THREE.Group();
  // 밝은 마네킹 재질 (살짝 푸른 흰색) + 관절은 조금 진한 색
  const skin = new THREE.MeshStandardMaterial({ color: "#eef2f8", roughness: 0.38, metalness: 0.04 });
  const joint = new THREE.MeshStandardMaterial({ color: "#c9d7ee", roughness: 0.35, metalness: 0.05 });
  const accent = new THREE.MeshStandardMaterial({ color: "#8fb8ff", roughness: 0.4, metalness: 0.05 });
  const geometries: THREE.BufferGeometry[] = [];

  function mesh(geometry: THREE.BufferGeometry, material: THREE.Material) {
    geometries.push(geometry);
    const m = new THREE.Mesh(geometry, material);
    m.castShadow = true;
    group.add(m);
    return m;
  }

  const segs = [...BODY, ...FINGER_SEGS].map((s) => ({ ...s, obj: mesh(new THREE.CylinderGeometry(s.r1, s.r2, 1, 18, 1), skin) }));
  const ballGeo = new THREE.SphereGeometry(1, 18, 12);
  geometries.push(ballGeo);
  const balls = BALLS.map(([i, r]) => {
    const m = new THREE.Mesh(ballGeo, joint);
    m.castShadow = true;
    m.scale.setScalar(r);
    group.add(m);
    return { i, m };
  });
  // 손가락 끝마디 공 (손가락 마디가 둥글게 이어지게)
  const knuckles = (["left", "right"] as const).flatMap((hand) =>
    [0, 1, 2, 3, 4].flatMap((k) => [0, 1, 2, 3].map((s) => {
      const m = new THREE.Mesh(ballGeo, s === 0 ? joint : skin);
      m.scale.setScalar(s === 3 ? 0.0085 : 0.0105);
      group.add(m);
      return { i: EXT.finger(hand, k, s), m };
    })),
  );
  const chest = mesh(new THREE.SphereGeometry(1, 28, 18), skin);
  const pelvis = mesh(new THREE.SphereGeometry(1, 24, 14), skin);
  const head = mesh(new THREE.SphereGeometry(1, 28, 20), skin);
  const visor = mesh(new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2.6), accent); // 얼굴 방향 표시
  const palms = [mesh(new THREE.BoxGeometry(1, 1, 1), skin), mesh(new THREE.BoxGeometry(1, 1, 1), skin)];

  const v = (f: Vec3[], i: number) => new THREE.Vector3(f[i][0], f[i][1], f[i][2]);
  const tmp = { a: new THREE.Vector3(), x: new THREE.Vector3(), y: new THREE.Vector3(), z: new THREE.Vector3(), m: new THREE.Matrix4() };

  function placeBetween(obj: THREE.Object3D, from: THREE.Vector3, to: THREE.Vector3) {
    const dir = tmp.a.subVectors(from, to);
    const length = Math.max(dir.length(), 0.001);
    obj.position.addVectors(from, to).multiplyScalar(0.5);
    obj.quaternion.setFromUnitVectors(UP, dir.divideScalar(length));
    obj.scale.set(1, length, 1);
  }

  function orient(obj: THREE.Object3D, up: THREE.Vector3, side: THREE.Vector3) {
    const y = tmp.y.copy(up).normalize();
    const x = tmp.x.copy(side).addScaledVector(y, -side.dot(y)).normalize();
    const z = tmp.z.crossVectors(x, y);
    obj.quaternion.setFromRotationMatrix(tmp.m.makeBasis(x, y, z));
  }

  function update(f: Vec3[]) {
    for (const s of segs) placeBetween(s.obj, v(f, s.a), v(f, s.b));
    for (const b of balls) b.m.position.copy(v(f, b.i));
    for (const k of knuckles) k.m.position.copy(v(f, k.i));

    const lS = v(f, J.lShoulder), rS = v(f, J.rShoulder), lH = v(f, J.lHip), rH = v(f, J.rHip);
    const shoulderSide = lS.clone().sub(rS);
    const hipSide = lH.clone().sub(rH);
    const chestP = v(f, EXT.chest), neck = v(f, EXT.neck), spineHigh = v(f, EXT.spineHigh), pel = v(f, EXT.pelvis);

    // 가슴: 어깨 너비의 납작한 타원
    chest.position.copy(chestP).lerp(spineHigh, 0.35);
    orient(chest, neck.clone().sub(spineHigh), shoulderSide);
    chest.scale.set(Math.max(shoulderSide.length() * 0.55, 0.14), 0.17, 0.1);
    // 골반
    pelvis.position.copy(pel);
    orient(pelvis, v(f, EXT.spineLow).sub(pel), hipSide);
    pelvis.scale.set(Math.max(hipSide.length() * 0.8, 0.14), 0.1, 0.1);

    // 머리와 얼굴 방향
    const hc = v(f, J.lEar).add(v(f, J.rEar)).multiplyScalar(0.5);
    const earSide = v(f, J.lEar).sub(v(f, J.rEar));
    const r = THREE.MathUtils.clamp(earSide.length() * 0.6, 0.085, 0.12);
    head.position.copy(hc).add(new THREE.Vector3(0, 0.01, 0));
    const headUp = hc.clone().sub(neck);
    orient(head, headUp, earSide.lengthSq() > 1e-6 ? earSide : shoulderSide);
    head.scale.set(r, r * 1.22, r * 1.1);
    // 얼굴 쪽(코 방향)을 향하는 반구 가리개
    const nose = v(f, 0);
    const faceDir = nose.clone().sub(hc).normalize();
    visor.position.copy(head.position);
    visor.quaternion.setFromUnitVectors(UP, faceDir);
    visor.scale.set(r * 1.03, r * 1.12, r * 1.03);

    // 손바닥: 손목 → 손가락 뿌리 가운데
    (["left", "right"] as const).forEach((hand, h) => {
      const wrist = v(f, hand === "left" ? J.lWrist : J.rWrist);
      const k1 = v(f, EXT.finger(hand, 1, 0));
      const k4 = v(f, EXT.finger(hand, 4, 0));
      const knuckleMid = k1.clone().add(k4).multiplyScalar(0.5);
      const palm = palms[h];
      palm.position.copy(wrist).lerp(knuckleMid, 0.5);
      orient(palm, knuckleMid.clone().sub(wrist), k1.clone().sub(k4));
      palm.scale.set(Math.max(k1.distanceTo(k4) + 0.02, 0.06), wrist.distanceTo(knuckleMid), 0.025);
    });
  }

  function dispose() {
    for (const g of new Set(geometries)) g.dispose();
    skin.dispose();
    joint.dispose();
    accent.dispose();
  }

  return { object: group, update, dispose };
}
