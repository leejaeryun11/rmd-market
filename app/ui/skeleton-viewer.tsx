"use client";

// 3D 미리보기: 관절 데이터를 80개 관절 가상 사람으로 그리고, 동작에 맞는 주변 환경(싱크대·작업대·침대 등)과
// 손에 드는 물건(접시·물걸레·상자 등)을 함께 보여 준다. 물건은 손이 잡는 순간부터 손을 따라 움직인다.
// 장면 사이를 부드럽게 이어 그려(보간) 뚝뚝 끊기지 않게 한다. 원본 영상은 쓰지 않는다 (PRD 7번).

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import type { JointData, Vec3 } from "@/lib/joints";
import { getScene, type HeldRule, type PropRule } from "@/lib/scenes";
import { EXT, extendFrame } from "@/lib/skeleton-ext";
import { createHumanFigure } from "@/app/ui/human-figure";
import { buildHeld, buildProp, buildRoom, disposeSceneMaterials } from "@/app/ui/scene-props";

type Hand = "left" | "right" | "both";
const UP = new THREE.Vector3(0, 1, 0);
const vec = (p: Vec3) => new THREE.Vector3(p[0], p[1], p[2]);

// 손으로 쥐는 곳: 손목·손가락 뿌리·가운뎃손가락 끝 사이
function grip(f: Vec3[], hand: "left" | "right"): THREE.Vector3 {
  const w = vec(f[hand === "left" ? 15 : 16]);
  const k = vec(f[EXT.finger(hand, 1, 0)]).add(vec(f[EXT.finger(hand, 4, 0)])).multiplyScalar(0.5);
  const tip = vec(f[EXT.finger(hand, 2, 3)]);
  return w.multiplyScalar(0.2).add(k.multiplyScalar(0.5)).add(tip.multiplyScalar(0.3));
}
function handPoint(f: Vec3[], hand: Hand): THREE.Vector3 {
  return hand === "both" ? grip(f, "left").add(grip(f, "right")).multiplyScalar(0.5) : grip(f, hand);
}
// 몸이 바라보는 수평 방향 (왼쪽 어깨 방향 × 위쪽)
function bodyForward(f: Vec3[]): THREE.Vector3 {
  const side = vec(f[11]).sub(vec(f[12]));
  const fwd = new THREE.Vector3().crossVectors(side, UP);
  fwd.y = 0;
  return fwd.lengthSq() > 1e-6 ? fwd.normalize() : new THREE.Vector3(0, 0, 1);
}
function handDir(f: Vec3[], hand: "left" | "right"): THREE.Vector3 {
  const w = vec(f[hand === "left" ? 15 : 16]);
  const k = vec(f[EXT.finger(hand, 1, 0)]).add(vec(f[EXT.finger(hand, 4, 0)])).multiplyScalar(0.5);
  return k.sub(w).normalize();
}
function handAcross(f: Vec3[], hand: "left" | "right"): THREE.Vector3 {
  return vec(f[EXT.finger(hand, 1, 0)]).sub(vec(f[EXT.finger(hand, 4, 0)])).normalize();
}

// 손이 가장 낮은·먼·높은 장면 번호
function pickFrame(frames: Vec3[][], hand: Hand, how: "low" | "far" | "high"): number {
  const hip0 = vec(frames[0][23]).add(vec(frames[0][24])).multiplyScalar(0.5);
  let best = 0;
  let bestScore = -Infinity;
  frames.forEach((f, i) => {
    const p = handPoint(f, hand);
    const score = how === "low" ? -p.y : how === "high" ? p.y : Math.hypot(p.x - hip0.x, p.z - hip0.z);
    if (score > bestScore + 1e-4) {
      bestScore = score;
      best = i;
    }
  });
  return best;
}

function lerpFrame(a: Vec3[], b: Vec3[], t: number): Vec3[] {
  return a.map((p, i) => [p[0] + (b[i][0] - p[0]) * t, p[1] + (b[i][1] - p[1]) * t, p[2] + (b[i][2] - p[2]) * t] as Vec3);
}

const UPRIGHT = new Set(["cup", "bowl", "plate", "bottle", "medicine", "partBox", "box", "tape", "sponge", "cloth", "wateringCan"]);

export default function SkeletonViewer({ joints, sceneKey }: { joints: JointData; sceneKey?: string }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const spec = getScene(sceneKey ?? "studio");

  useEffect(() => {
    const box = boxRef.current;
    if (!box || joints.frames.length === 0) return;
    const scene3 = getScene(sceneKey ?? "studio");

    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#f4f6fb");
    scene.fog = new THREE.Fog("#f4f6fb", 6, 11);
    const camera = new THREE.PerspectiveCamera(42, box.clientWidth / box.clientHeight, 0.05, 50);
    camera.position.set(3.0, 1.75, 2.2);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(box.clientWidth, box.clientHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.domElement.setAttribute("aria-label", "3D 동작 미리보기");
    box.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 0.85, 0.35);
    controls.enableDamping = true;
    controls.update();

    // 빛: 하늘빛 전체 조명 + 그림자를 만드는 해
    scene.add(new THREE.HemisphereLight("#ffffff", "#dfe6f2", 1.4));
    const sun = new THREE.DirectionalLight("#ffffff", 1.6);
    sun.position.set(2.5, 4.5, 3);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 0.5, far: 12 });
    sun.shadow.radius = 4;
    scene.add(sun);

    scene.add(buildRoom(scene3.room));

    // 1) 손을 편 상태의 확장 뼈대로 잡는 장면과 물건 자리를 정한다
    const plain = joints.frames.map((f) => extendFrame(f));
    const n = plain.length;
    const helds = (scene3.held ?? []).map((rule: HeldRule) => {
      const g = rule.mode === "always" ? 0 : pickFrame(plain, rule.hand, rule.at ?? "far");
      const rest = rule.mode === "always" ? null : handPoint(plain[g], rule.hand);
      const restHeading = rule.mode === "always" ? 0 : Math.atan2(bodyForward(plain[g]).x, bodyForward(plain[g]).z);
      const attached = (i: number) => (rule.mode === "always" ? true : rule.mode === "pickup" ? i >= g : i < g);
      return { rule, g, rest, restHeading, attached };
    });
    // 2) 물건을 쥔 손은 손가락을 굽혀 다시 계산한다
    const grasp = (i: number, side: "left" | "right") =>
      helds.some((h) => h.attached(i) && (h.rule.hand === side || h.rule.hand === "both"));
    const frames = joints.frames.map((f, i) =>
      extendFrame(f, [grasp(i, "left") ? 0.75 : 0.22, grasp(i, "right") ? 0.75 : 0.22]),
    );

    // 3) 주변 물건 배치: 손이 닿는 곳에 맞춘다
    const avg = frames.reduce((s, f) => s.add(handPoint(f, "both")), new THREE.Vector3()).multiplyScalar(1 / n);
    function anchorOf(rule: PropRule): THREE.Vector3 {
      const hand = rule.hand ?? "both";
      switch (rule.anchor) {
        case "origin":
          return new THREE.Vector3();
        case "avg":
          return avg.clone();
        case "toeFar": {
          let best = vec(frames[0][32]);
          for (const f of frames) if (f[32][2] > best.z) best = vec(f[32]);
          return best;
        }
        default:
          return handPoint(frames[pickFrame(frames, hand, rule.anchor)], hand);
      }
    }
    for (const rule of scene3.props ?? []) {
      const a = anchorOf(rule);
      const top = rule.place === "top" ? a.y - (rule.drop ?? 0) : a.y;
      const { object, depth } = buildProp(rule.kind, top);
      const flat = new THREE.Vector3(a.x, 0, a.z);
      const dir = flat.lengthSq() > 0.01 ? flat.clone().normalize() : new THREE.Vector3(0, 0, 1);
      const off = rule.offset ?? [0, 0, 0];
      if (rule.anchor === "origin") {
        object.position.set(off[0], 0, off[2]);
        object.rotation.y = rule.rotY ?? 0;
      } else {
        // 윗면에 손이 닿는 물건은 사람 쪽 가장자리가 손 아래 오도록 안쪽으로 민다
        const push = rule.place === "top" ? Math.max(depth / 2 - 0.08, 0) : 0;
        object.position.copy(flat).addScaledVector(dir, push).add(new THREE.Vector3(off[0], 0, off[2]));
        object.rotation.y = Math.atan2(dir.x, dir.z) + (rule.rotY ?? 0);
      }
      object.traverse((o) => {
        if (o instanceof THREE.Mesh) o.receiveShadow = true;
      });
      scene.add(object);
    }

    // 4) 손에 드는 물건 (자루·카트·휠체어·이불은 손 위치에 따라 모양을 다시 맞춘다)
    const unit = new THREE.CylinderGeometry(1, 1, 1, 14);
    const shapes: THREE.BufferGeometry[] = [unit];
    const m = (color: string, rough = 0.5) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0.08 });
    const heldMats: THREE.Material[] = [];
    function part(geo: THREE.BufferGeometry, color: string, rough?: number) {
      const mat = m(color, rough);
      heldMats.push(mat);
      if (geo !== unit) shapes.push(geo);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = true;
      scene.add(mesh);
      return mesh;
    }
    function rod(mesh: THREE.Mesh, from: THREE.Vector3, to: THREE.Vector3, r: number) {
      const d = to.clone().sub(from);
      const len = Math.max(d.length(), 0.001);
      mesh.position.copy(from).add(to).multiplyScalar(0.5);
      mesh.quaternion.setFromUnitVectors(UP, d.divideScalar(len));
      mesh.scale.set(r, len, r);
    }

    type Updater = (f: Vec3[], i: number) => void;
    const updaters: Updater[] = [];
    for (const h of helds) {
      const { kind, hand } = h.rule;
      if (kind === "mop" || kind === "vacuum") {
        const pole = part(unit, kind === "mop" ? "#9fb7d9" : "#b9c2cf");
        const head = part(new THREE.BoxGeometry(kind === "mop" ? 0.38 : 0.3, kind === "mop" ? 0.035 : 0.07, kind === "mop" ? 0.13 : 0.18), kind === "mop" ? "#8fc9ff" : "#5b6472", 0.9);
        const pad = kind === "mop" ? part(new THREE.BoxGeometry(0.4, 0.012, 0.15), "#ffffff", 1) : null;
        updaters.push((f) => {
          const fwd = bodyForward(f);
          let top: THREE.Vector3;
          let floor: THREE.Vector3;
          if (hand === "both") {
            const l = grip(f, "left");
            const r = grip(f, "right");
            const [hi, lo] = l.y > r.y ? [l, r] : [r, l];
            const d = lo.clone().sub(hi);
            top = hi.clone().addScaledVector(d.clone().normalize(), -0.12);
            floor = d.y < -0.05 ? hi.clone().addScaledVector(d, hi.y / -d.y) : lo.clone().addScaledVector(fwd, 0.6);
          } else {
            top = grip(f, hand).addScaledVector(UP, 0.05);
            floor = grip(f, hand).addScaledVector(fwd, 0.55);
          }
          // 바닥 쪽 끝이 몸에서 너무 멀거나 가깝지 않게
          const hip = vec(f[23]).add(vec(f[24])).multiplyScalar(0.5);
          const flat = new THREE.Vector3(floor.x - hip.x, 0, floor.z - hip.z);
          const dist = THREE.MathUtils.clamp(flat.length(), 0.45, 1.1);
          floor = hip.clone().add(flat.lengthSq() > 1e-6 ? flat.normalize().multiplyScalar(dist) : fwd.clone().multiplyScalar(dist));
          floor.y = kind === "mop" ? 0.035 : 0.05;
          rod(pole, top, floor, 0.014);
          head.position.copy(floor);
          head.rotation.set(0, Math.atan2(fwd.x, fwd.z), 0);
          if (pad) {
            pad.position.copy(floor).setY(0.008);
            pad.rotation.copy(head.rotation);
          }
        });
      } else if (kind === "cart" || kind === "wheelchair") {
        const bar = part(unit, "#5b6472");
        const posts = [part(unit, "#5b6472"), part(unit, "#5b6472")];
        const body = part(new THREE.BoxGeometry(kind === "cart" ? 0.6 : 0.5, kind === "cart" ? 0.35 : 0.06, kind === "cart" ? 0.85 : 0.45), kind === "cart" ? "#7fb0ff" : "#c3cad4");
        const back = kind === "wheelchair" ? part(new THREE.BoxGeometry(0.46, 0.45, 0.04), "#7fb0ff") : null;
        const wheelGeo = new THREE.CylinderGeometry(kind === "cart" ? 0.07 : 0.28, kind === "cart" ? 0.07 : 0.28, 0.03, 24);
        const wheels = [part(wheelGeo, "#3a414c"), part(wheelGeo, "#3a414c")];
        updaters.push((f) => {
          const l = grip(f, "left");
          const r = grip(f, "right");
          const fwd = bodyForward(f);
          const heading = Math.atan2(fwd.x, fwd.z);
          rod(bar, l, r, 0.016);
          const mid = l.clone().add(r).multiplyScalar(0.5);
          const near = mid.clone().addScaledVector(fwd, 0.12);
          const seatY = kind === "cart" ? 0.35 : 0.48;
          const center = near.clone().addScaledVector(fwd, kind === "cart" ? 0.45 : 0.28).setY(seatY);
          [l, r].forEach((p, k) => rod(posts[k], p, p.clone().addScaledVector(fwd, 0.12).setY(seatY), 0.012));
          body.position.copy(center);
          body.rotation.set(0, heading, 0);
          if (back) {
            back.position.copy(near).setY(seatY + 0.25);
            back.rotation.set(0, heading, 0);
          }
          const side = new THREE.Vector3().crossVectors(UP, fwd).normalize();
          wheels.forEach((w, k) => {
            const wy = kind === "cart" ? 0.07 : 0.28;
            w.position.copy(center).addScaledVector(side, (k ? 1 : -1) * (kind === "cart" ? 0.28 : 0.27)).setY(wy);
            w.rotation.set(0, heading, Math.PI / 2);
          });
        });
      } else if (kind === "blanket" || kind === "laundry") {
        const sheet = part(new THREE.BoxGeometry(1, 1, 0.006), kind === "blanket" ? "#8fb8ff" : "#ffd0da", 0.95);
        updaters.push((f) => {
          const l = grip(f, "left");
          const r = grip(f, "right");
          const fwd = bodyForward(f);
          const x = l.clone().sub(r);
          const width = x.length() + (kind === "blanket" ? 0.5 : 0.08);
          const len = kind === "blanket" ? Math.max(Math.min(l.y, r.y) - 0.05, 0.6) : 0.32;
          const drop = (kind === "blanket" ? fwd.clone().multiplyScalar(0.55) : fwd.clone().multiplyScalar(0.7)).add(new THREE.Vector3(0, kind === "blanket" ? -0.85 : -0.4, 0)).normalize();
          const xs = x.normalize();
          const z = new THREE.Vector3().crossVectors(xs, drop).normalize();
          sheet.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(xs, drop, z));
          sheet.position.copy(l.clone().add(r).multiplyScalar(0.5)).addScaledVector(drop, len / 2);
          sheet.scale.set(width, len, 1);
        });
      } else {
        const obj = buildHeld(kind);
        obj.traverse((o) => {
          if (o instanceof THREE.Mesh) o.castShadow = true;
        });
        scene.add(obj);
        updaters.push((f, i) => {
          if (!h.attached(i) && h.rest) {
            obj.position.copy(h.rest);
            obj.rotation.set(0, h.restHeading, 0);
            return;
          }
          obj.position.copy(handPoint(f, hand));
          const one = hand === "both" ? "right" : hand;
          if (UPRIGHT.has(kind)) {
            const fwd = bodyForward(f);
            obj.quaternion.setFromAxisAngle(UP, Math.atan2(fwd.x, fwd.z));
          } else if (kind === "hammer") {
            obj.quaternion.setFromUnitVectors(UP, handAcross(f, one));
          } else {
            obj.quaternion.setFromUnitVectors(UP, handDir(f, one));
          }
        });
      }
    }

    // 5) 가상 사람
    const figure = createHumanFigure();
    scene.add(figure.object);

    const start = performance.now();
    let raf = 0;
    function tick(now: number) {
      const t = (Math.max(0, now - start) / 1000) * joints.fps;
      const i0 = Math.floor(t) % n;
      const i1 = (i0 + 1) % n;
      // 반복 처음으로 돌아갈 때는 이어 그리지 않는다
      const f = i1 === 0 ? frames[i0] : lerpFrame(frames[i0], frames[i1], t - Math.floor(t));
      figure.update(f);
      for (const u of updaters) u(f, i0);
      controls.update();
      renderer.render(scene, camera);
      raf = requestAnimationFrame(tick);
    }
    raf = requestAnimationFrame(tick);

    const resize = new ResizeObserver(() => {
      camera.aspect = box.clientWidth / box.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(box.clientWidth, box.clientHeight);
    });
    resize.observe(box);

    return () => {
      cancelAnimationFrame(raf);
      resize.disconnect();
      controls.dispose();
      figure.dispose();
      scene.traverse((o) => {
        if (o instanceof THREE.Mesh) o.geometry.dispose();
      });
      for (const g of shapes) g.dispose();
      for (const mt of heldMats) mt.dispose();
      disposeSceneMaterials();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [joints, sceneKey]);

  return (
    <div className="relative">
      <div
        ref={boxRef}
        className="aspect-square w-full cursor-grab overflow-hidden rounded-2xl border border-white/80 shadow-[0_12px_32px_rgb(15_23_42/0.08)] active:cursor-grabbing"
      />
      <p className="pointer-events-none absolute left-3 top-3 rounded-full bg-white/75 px-3 py-1 text-xs font-medium text-slate-700 shadow-sm backdrop-blur">
        가상 환경 · {spec.label}
      </p>
      <p className="pointer-events-none absolute inset-x-0 bottom-3 mx-auto w-fit rounded-full bg-black/55 px-3 py-1 text-xs text-white backdrop-blur">
        관절 80개 가상 형상 · 끌어서 돌리기 · 휠로 확대
      </p>
    </div>
  );
}
