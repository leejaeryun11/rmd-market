// 3D 미리보기의 가상 사람 형상: 33개 관절 좌표를 따라 머리·몸통·팔·다리를 입체로 그린다.
// 빛나는 격자 무늬(홀로그램) 사람 모양이라 원본 영상 없이도 어떤 동작인지 알아볼 수 있다 (PRD 7번).
// 브라우저 화면 전용 코드 (three.js)

import * as THREE from "three";
import type { Vec3 } from "@/lib/joints";

// MediaPipe 관절 번호
const J = {
  lEar: 7, rEar: 8,
  lShoulder: 11, rShoulder: 12, lElbow: 13, rElbow: 14, lWrist: 15, rWrist: 16,
  lPinky: 17, rPinky: 18, lIndex: 19, rIndex: 20,
  lHip: 23, rHip: 24, lKnee: 25, rKnee: 26, lAnkle: 27, rAnkle: 28,
  lHeel: 29, rHeel: 30, lToe: 31, rToe: 32,
} as const;

type Point = (f: Vec3[]) => THREE.Vector3;
const at = (i: number): Point => (f) => new THREE.Vector3(...f[i]);
const mid = (a: number, b: number): Point => (f) => new THREE.Vector3(...f[a]).add(new THREE.Vector3(...f[b])).multiplyScalar(0.5);
const headCenter: Point = (f) => mid(J.lEar, J.rEar)(f).add(new THREE.Vector3(0, 0.01, 0));
const neckBase: Point = (f) => mid(J.lShoulder, J.rShoulder)(f).add(new THREE.Vector3(0, 0.02, 0));

// 팔다리: 두 관절 사이를 잇는 원기둥 (from 쪽 두께 → to 쪽 두께, 단위 미터)
const LIMBS: { from: Point; to: Point; r1: number; r2: number }[] = [
  { from: neckBase, to: headCenter, r1: 0.055, r2: 0.045 }, // 목
  { from: at(J.lShoulder), to: at(J.lElbow), r1: 0.052, r2: 0.042 }, // 윗팔
  { from: at(J.rShoulder), to: at(J.rElbow), r1: 0.052, r2: 0.042 },
  { from: at(J.lElbow), to: at(J.lWrist), r1: 0.042, r2: 0.03 }, // 아래팔
  { from: at(J.rElbow), to: at(J.rWrist), r1: 0.042, r2: 0.03 },
  { from: at(J.lWrist), to: mid(J.lPinky, J.lIndex), r1: 0.03, r2: 0.034 }, // 손
  { from: at(J.rWrist), to: mid(J.rPinky, J.rIndex), r1: 0.03, r2: 0.034 },
  { from: at(J.lHip), to: at(J.lKnee), r1: 0.082, r2: 0.056 }, // 허벅지
  { from: at(J.rHip), to: at(J.rKnee), r1: 0.082, r2: 0.056 },
  { from: at(J.lKnee), to: at(J.lAnkle), r1: 0.056, r2: 0.038 }, // 종아리
  { from: at(J.rKnee), to: at(J.rAnkle), r1: 0.056, r2: 0.038 },
  { from: at(J.lHeel), to: at(J.lToe), r1: 0.036, r2: 0.03 }, // 발
  { from: at(J.rHeel), to: at(J.rToe), r1: 0.036, r2: 0.03 },
];

// 관절 둥근 부분: 팔다리 이음매가 끊겨 보이지 않게 공을 둔다
const BALLS: { at: Point; r: number }[] = [
  { at: at(J.lShoulder), r: 0.058 }, { at: at(J.rShoulder), r: 0.058 },
  { at: at(J.lElbow), r: 0.043 }, { at: at(J.rElbow), r: 0.043 },
  { at: at(J.lWrist), r: 0.031 }, { at: at(J.rWrist), r: 0.031 },
  { at: at(J.lKnee), r: 0.057 }, { at: at(J.rKnee), r: 0.057 },
  { at: at(J.lAnkle), r: 0.04 }, { at: at(J.rAnkle), r: 0.04 },
  { at: at(J.lHip), r: 0.08 }, { at: at(J.rHip), r: 0.08 },
];

const UP = new THREE.Vector3(0, 1, 0);

// 홀로그램 재질: 은은하게 비치는 면 + 빛나는 격자선
function makeMaterials() {
  return {
    fill: new THREE.MeshBasicMaterial({
      color: "#0e7490",
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    }),
    wire: new THREE.MeshBasicMaterial({
      color: "#5eead4",
      wireframe: true,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  };
}

export type HumanFigure = {
  object: THREE.Group;
  update: (frame: Vec3[]) => void;
  dispose: () => void;
};

export function createHumanFigure(): HumanFigure {
  const group = new THREE.Group();
  const { fill, wire } = makeMaterials();
  const geometries: THREE.BufferGeometry[] = [];

  // 같은 모양을 면과 격자선 두 번 그려 홀로그램처럼 보이게 한다
  function part(geometry: THREE.BufferGeometry): THREE.Group {
    geometries.push(geometry);
    const g = new THREE.Group();
    g.add(new THREE.Mesh(geometry, fill), new THREE.Mesh(geometry, wire));
    group.add(g);
    return g;
  }

  const limbs = LIMBS.map((l) => ({ ...l, obj: part(new THREE.CylinderGeometry(l.r1, l.r2, 1, 14, 6, true)) }));
  const ballGeo = new THREE.SphereGeometry(1, 12, 8);
  const balls = BALLS.map((b) => {
    const obj = part(ballGeo);
    obj.scale.setScalar(b.r);
    return { ...b, obj };
  });
  // 몸통: 어깨 쪽이 넓고 허리 쪽이 좁은 원기둥, 골반: 납작한 공, 머리: 세로로 긴 공
  const torso = part(new THREE.CylinderGeometry(1, 0.78, 1, 24, 10, false));
  const pelvis = part(new THREE.SphereGeometry(1, 20, 12));
  const head = part(new THREE.SphereGeometry(1, 20, 16));

  const tmp = { a: new THREE.Vector3(), b: new THREE.Vector3(), x: new THREE.Vector3(), y: new THREE.Vector3(), z: new THREE.Vector3(), m: new THREE.Matrix4() };

  // 두 점 사이에 원기둥을 놓는다 (+y 끝이 from 쪽)
  function placeBetween(obj: THREE.Object3D, from: THREE.Vector3, to: THREE.Vector3) {
    const dir = tmp.a.subVectors(from, to);
    const length = Math.max(dir.length(), 0.001);
    obj.position.addVectors(from, to).multiplyScalar(0.5);
    obj.quaternion.setFromUnitVectors(UP, dir.divideScalar(length));
    obj.scale.set(1, length, 1);
  }

  // 세로축(up)과 좌우 방향(side)으로 몸의 방향을 정한다
  function orient(obj: THREE.Object3D, up: THREE.Vector3, side: THREE.Vector3) {
    const y = tmp.y.copy(up).normalize();
    const x = tmp.x.copy(side).addScaledVector(y, -side.dot(y)).normalize();
    const z = tmp.z.crossVectors(x, y);
    obj.quaternion.setFromRotationMatrix(tmp.m.makeBasis(x, y, z));
  }

  function update(f: Vec3[]) {
    for (const l of limbs) placeBetween(l.obj, l.from(f), l.to(f));
    for (const b of balls) b.obj.position.copy(b.at(f));

    const lS = at(J.lShoulder)(f), rS = at(J.rShoulder)(f), lH = at(J.lHip)(f), rH = at(J.rHip)(f);
    const shoulderMid = lS.clone().add(rS).multiplyScalar(0.5);
    const hipMid = lH.clone().add(rH).multiplyScalar(0.5);
    const spine = shoulderMid.clone().sub(hipMid);
    const shoulderSide = lS.clone().sub(rS);
    const hipSide = lH.clone().sub(rH);

    // 몸통: 골반 조금 위부터 어깨 높이까지
    const top = shoulderMid.clone().addScaledVector(spine, 0.04);
    const bottom = hipMid.clone().addScaledVector(spine, 0.12);
    torso.position.addVectors(top, bottom).multiplyScalar(0.5);
    orient(torso, spine, shoulderSide);
    torso.scale.set(Math.max(shoulderSide.length() * 0.5, 0.12), top.distanceTo(bottom), 0.1);

    // 골반
    pelvis.position.copy(hipMid).addScaledVector(spine, 0.06);
    orient(pelvis, spine, hipSide);
    pelvis.scale.set(Math.max(hipSide.length() * 0.75, 0.13), 0.11, 0.1);

    // 머리: 두 귀 사이 가운데. 귀 사이 거리로 크기를 정한다
    const hc = headCenter(f);
    const earSide = at(J.lEar)(f).sub(at(J.rEar)(f));
    const r = THREE.MathUtils.clamp(earSide.length() * 0.6, 0.08, 0.13);
    head.position.copy(hc);
    orient(head, hc.clone().sub(shoulderMid), earSide.lengthSq() > 1e-6 ? earSide : shoulderSide);
    head.scale.set(r, r * 1.25, r * 1.1);
  }

  function dispose() {
    for (const g of new Set(geometries)) g.dispose();
    fill.dispose();
    wire.dispose();
  }

  return { object: group, update, dispose };
}
