// 3D 미리보기의 주변 물건(가구·기계)과 손에 드는 물건을 간단한 입체 도형으로 만든다.
// 밝은 파스텔 색 재질. 모든 물건은 바닥(y = 0)에 서도록 만들고, 앞쪽은 -z (사람 쪽)를 본다.
// 브라우저 화면 전용 코드 (three.js)

import * as THREE from "three";
import type { HeldKind, PropKind, Room } from "@/lib/scenes";

const mats = new Map<string, THREE.MeshStandardMaterial>();
function mat(color: string, opts: Partial<THREE.MeshStandardMaterialParameters> = {}): THREE.MeshStandardMaterial {
  const key = color + JSON.stringify(opts);
  let m = mats.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.05, ...opts });
    mats.set(key, m);
  }
  return m;
}

export function disposeSceneMaterials() {
  for (const m of mats.values()) m.dispose();
  mats.clear();
}

const C = {
  wood: "#d9b98f", woodDark: "#b48a5e", white: "#f8f9fb", steel: "#c3cad4", dark: "#5b6472",
  blue: "#7fb0ff", mint: "#9fe0cf", pink: "#ffb3c1", yellow: "#ffd66b", green: "#8fd19e",
  glass: "#dbe9ff", cardboard: "#d8b07a", red: "#ff8a80", sheet: "#eaf2ff",
};

function box(w: number, h: number, d: number, color: string, x = 0, y = 0, z = 0, opts?: Partial<THREE.MeshStandardMaterialParameters>) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color, opts));
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}
function cyl(r1: number, r2: number, h: number, color: string, x = 0, y = 0, z = 0, opts?: Partial<THREE.MeshStandardMaterialParameters>) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, 24), mat(color, opts));
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}
function group(...children: THREE.Object3D[]) {
  const g = new THREE.Group();
  g.add(...children);
  return g;
}
// 네 다리 탁자 모양 (윗면 높이 top)
function legged(w: number, d: number, top: number, color: string, legColor: string, thick = 0.04) {
  const g = group(box(w, thick, d, color, 0, top - thick / 2, 0));
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    g.add(box(0.04, top - thick, 0.04, legColor, (sx * (w - 0.08)) / 2, (top - thick) / 2, (sz * (d - 0.08)) / 2));
  }
  return g;
}

// 주변 물건. top: 윗면을 맞출 높이 (탁자·작업대 등). 깊이(depth)도 돌려줘 사람 쪽 가장자리에 맞춘다
export function buildProp(kind: PropKind, top: number): { object: THREE.Group; depth: number } {
  const t = THREE.MathUtils.clamp(top, 0.3, 1.9);
  switch (kind) {
    case "table":
      return { object: legged(1.1, 0.7, t, C.wood, C.woodDark), depth: 0.7 };
    case "workbench": {
      const g = legged(1.4, 0.7, t, C.steel, C.dark, 0.05);
      g.add(box(1.3, 0.04, 0.6, C.dark, 0, 0.18, 0)); // 아래 선반
      g.add(box(0.12, 0.05, 0.08, C.blue, 0.4, t + 0.025, 0.05)); // 부품
      g.add(box(0.2, 0.02, 0.15, C.yellow, -0.35, t + 0.01, 0.1)); // 작업판
      return { object: g, depth: 0.7 };
    }
    case "counter":
      return { object: group(box(1.2, 0.9, 0.6, C.white, 0, 0.45, 0), box(1.22, 0.04, 0.62, C.steel, 0, 0.92, 0)), depth: 0.6 };
    case "sink": {
      const g = group(box(1.5, t - 0.03, 0.62, C.white, 0, (t - 0.03) / 2, 0));
      // 상판: 가운데 개수대 구멍을 남기고 네 조각
      g.add(box(0.5, 0.04, 0.62, C.steel, -0.5, t, 0), box(0.5, 0.04, 0.62, C.steel, 0.5, t, 0));
      g.add(box(0.5, 0.04, 0.1, C.steel, 0, t, -0.26), box(0.5, 0.04, 0.1, C.steel, 0, t, 0.26));
      g.add(box(0.48, 0.02, 0.4, C.steel, 0, t - 0.18, 0, { metalness: 0.6, roughness: 0.25 })); // 개수대 바닥
      g.add(cyl(0.015, 0.015, 0.3, C.steel, 0, t + 0.15, 0.27, { metalness: 0.7, roughness: 0.2 })); // 수도꼭지
      g.add(box(0.03, 0.03, 0.16, C.steel, 0, t + 0.3, 0.2, { metalness: 0.7, roughness: 0.2 }));
      // 옆 건조대의 그릇들
      for (let i = 0; i < 3; i++) g.add(cyl(0.1, 0.07, 0.04, C.white, 0.5, t + 0.05 + i * 0.045, 0));
      g.add(cyl(0.05, 0.04, 0.1, C.blue, -0.55, t + 0.07, 0.05)); // 세제
      return { object: g, depth: 0.62 };
    }
    case "shelf": {
      const g = group(box(1.0, 0.03, 0.32, C.white, 0, t, 0), box(1.0, 0.03, 0.32, C.white, 0, t + 0.35, 0));
      g.add(box(0.03, t + 0.5, 0.32, C.white, -0.5, (t + 0.5) / 2, 0), box(0.03, t + 0.5, 0.32, C.white, 0.5, (t + 0.5) / 2, 0));
      g.add(box(1.0, t + 0.5, 0.02, "#eef1f6", 0, (t + 0.5) / 2, 0.16));
      for (let i = 0; i < 3; i++) g.add(cyl(0.06, 0.05, 0.09, [C.pink, C.mint, C.yellow][i], -0.3 + i * 0.12, t + 0.395, 0));
      return { object: g, depth: 0.32 };
    }
    case "rack": {
      const g = new THREE.Group();
      for (const y of [0.15, t - 0.4, t]) {
        g.add(box(1.2, 0.03, 0.45, C.steel, 0, y, 0));
        for (let i = 0; i < 3; i++) g.add(box(0.22, 0.15, 0.3, [C.cardboard, C.blue, C.cardboard][i], -0.4 + i * 0.4, y + 0.09, 0));
      }
      for (const sx of [-0.6, 0.6]) for (const sz of [-0.2, 0.2]) g.add(box(0.04, t + 0.4, 0.04, C.dark, sx, (t + 0.4) / 2, sz));
      return { object: g, depth: 0.45 };
    }
    case "fridge": {
      const g = group(box(0.75, 1.8, 0.7, C.white, 0, 0.9, 0.35));
      const door = box(0.75, 1.1, 0.04, "#f1f4f9", -0.33, 1.2, -0.02);
      door.geometry.translate(0.37, 0, 0);
      door.rotation.y = -1.2; // 열린 문
      g.add(door, box(0.68, 0.02, 0.6, C.glass, 0, 0.95, 0.35), box(0.68, 0.02, 0.6, C.glass, 0, 1.3, 0.35));
      g.add(cyl(0.035, 0.035, 0.2, C.green, 0.2, 1.06, 0.3), cyl(0.05, 0.05, 0.1, C.yellow, -0.15, 1.01, 0.4));
      return { object: g, depth: 0.1 };
    }
    case "plant":
      return {
        object: group(
          cyl(0.16, 0.12, 0.3, C.cardboard, 0, 0.15, 0),
          ...[0, 1, 2, 3, 4].map((i) => {
            const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), mat(C.green));
            leaf.position.set(Math.cos(i * 1.3) * 0.08, 0.45 + (i % 2) * 0.12, Math.sin(i * 1.3) * 0.08);
            leaf.castShadow = true;
            return leaf;
          }),
        ),
        depth: 0.3,
      };
    case "bed": {
      const h = THREE.MathUtils.clamp(top > 0.3 ? t : 0.55, 0.4, 0.8);
      const g = legged(1.0, 2.0, h - 0.15, C.steel, C.dark);
      g.add(box(0.95, 0.15, 1.95, C.sheet, 0, h - 0.075, 0), box(0.6, 0.1, 0.3, C.white, 0, h + 0.05, 0.8));
      g.add(box(0.97, 0.05, 1.1, C.blue, 0, h + 0.02, -0.35, { roughness: 0.9 }));
      return { object: g, depth: 1.0 };
    }
    case "nightstand":
      return { object: group(box(0.45, 0.6, 0.4, C.white, 0, 0.3, 0), cyl(0.04, 0.035, 0.1, C.glass, 0.1, 0.65, 0)), depth: 0.4 };
    case "conveyor": {
      const g = legged(0.6, 1.6, t - 0.06, C.dark, C.dark);
      g.add(box(0.55, 0.05, 1.6, "#3a414c", 0, t - 0.03, 0));
      for (let i = -3; i <= 3; i++) g.add(cyl(0.03, 0.03, 0.58, C.steel, 0, t - 0.06, i * 0.22).rotateZ(Math.PI / 2));
      g.add(box(0.3, 0.2, 0.3, C.cardboard, 0, t + 0.1, 0.45));
      return { object: g, depth: 0.6 };
    }
    case "lever": {
      // 기계 몸체 + 레버. 레버 손잡이가 손이 가장 멀리 간 곳(기준점)에 오도록 몸체를 뒤에 둔다
      const g = group(box(0.8, 1.3, 0.5, C.steel, 0, 0.65, 0.35), box(0.3, 0.2, 0.05, C.yellow, 0, 1.1, 0.09));
      const arm = cyl(0.02, 0.02, 0.35, C.dark, 0, t - 0.1, 0.1);
      arm.rotation.x = 0.5;
      g.add(arm, cyl(0.04, 0.04, 0.12, C.red, 0, t, 0).rotateZ(Math.PI / 2));
      return { object: g, depth: 0.05 };
    }
    case "panel": {
      const g = group(box(0.7, 1.5, 0.3, C.steel, 0, 0.75, 0.2), box(0.5, 0.35, 0.02, C.dark, 0, 1.35, 0.04));
      g.add(cyl(0.035, 0.035, 0.03, C.green, 0, t, 0.04).rotateX(Math.PI / 2), cyl(0.035, 0.035, 0.03, C.red, 0.15, t, 0.04).rotateX(Math.PI / 2));
      return { object: g, depth: 0.05 };
    }
    case "door": {
      const g = group(box(0.9, 2.05, 0.06, C.wood, -0.38, 1.025, 0.05), box(0.08, 2.1, 0.12, C.white, 0.12, 1.05, 0.05));
      g.add(cyl(0.02, 0.02, 0.14, C.steel, 0, t, -0.04, { metalness: 0.7, roughness: 0.2 }).rotateZ(Math.PI / 2));
      return { object: g, depth: 0.02 };
    }
    case "pallet": {
      const g = group(box(1.0, 0.12, 1.0, C.woodDark, 0, 0.06, 0));
      for (let i = 0; i < 4; i++) g.add(box(0.4, 0.3, 0.4, C.cardboard, (i % 2) * 0.45 - 0.22, 0.27, Math.floor(i / 2) * 0.45 - 0.22));
      g.add(box(0.4, 0.3, 0.4, C.cardboard, 0, 0.57, 0));
      return { object: g, depth: 1.0 };
    }
    case "mat":
      return { object: group(box(1.0, 0.02, 1.8, C.mint, 0, 0.01, 0, { roughness: 0.9 })), depth: 1.8 };
    case "rug":
      return { object: group(box(1.8, 0.01, 1.2, C.pink, 0, 0.005, 0, { roughness: 0.95 })), depth: 1.2 };
    case "chair": {
      const g = legged(0.45, 0.45, 0.46, C.wood, C.woodDark);
      g.add(box(0.45, 0.45, 0.04, C.wood, 0, 0.7, -0.2));
      return { object: g, depth: 0.45 };
    }
    case "ball": {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.11, 24, 16), mat(C.white));
      b.position.y = 0.11;
      b.castShadow = true;
      return { object: group(b), depth: 0.22 };
    }
  }
}

// 손에 드는 물건. 원점이 손으로 잡는 곳. 위쪽(+y)이 물건의 위
export function buildHeld(kind: HeldKind): THREE.Group {
  switch (kind) {
    case "cup":
      return group(cyl(0.04, 0.034, 0.1, C.white, 0, 0, 0), cyl(0.036, 0.036, 0.005, "#c8a27a", 0, 0.045, 0));
    case "bowl":
      return group(cyl(0.1, 0.06, 0.06, C.white, 0, 0, 0));
    case "plate":
      return group(cyl(0.12, 0.1, 0.015, C.white, 0, 0, 0));
    case "sponge":
      return group(box(0.09, 0.035, 0.06, C.yellow, 0, -0.02, 0), box(0.09, 0.012, 0.06, C.green, 0, -0.043, 0));
    case "cloth":
      return group(box(0.18, 0.01, 0.14, C.blue, 0, -0.03, 0, { roughness: 0.95 }));
    case "bottle":
      return group(cyl(0.035, 0.035, 0.2, C.green, 0, 0, 0, { transparent: true, opacity: 0.85 }), cyl(0.015, 0.015, 0.04, C.white, 0, 0.12, 0));
    case "wateringCan": {
      const spout = cyl(0.012, 0.018, 0.25, C.mint, 0, -0.12, 0.15);
      spout.rotation.x = 1.0;
      return group(cyl(0.08, 0.08, 0.16, C.mint, 0, -0.14, 0), spout);
    }
    case "screwdriver":
      // 손 방향(+y)으로 자루와 날
      return group(cyl(0.015, 0.018, 0.1, C.yellow, 0, 0.02, 0), cyl(0.004, 0.004, 0.1, C.steel, 0, 0.12, 0, { metalness: 0.8, roughness: 0.2 }));
    case "hammer":
      return group(cyl(0.014, 0.014, 0.3, C.woodDark, 0, 0.08, 0), box(0.12, 0.04, 0.04, C.dark, 0, 0.23, 0, { metalness: 0.6, roughness: 0.3 }));
    case "thermometer":
      return group(box(0.03, 0.14, 0.02, C.white, 0, 0.06, 0), box(0.018, 0.03, 0.005, C.blue, 0, 0.09, 0.011));
    case "tape":
      return group(cyl(0.05, 0.05, 0.04, C.cardboard, 0, 0, 0).rotateX(Math.PI / 2));
    case "medicine":
      return group(cyl(0.025, 0.022, 0.05, C.white, 0, 0, 0), cyl(0.008, 0.008, 0.008, C.pink, 0, 0.022, 0));
    case "partBox":
      return group(box(0.2, 0.12, 0.25, C.blue, 0, -0.05, 0));
    case "box":
      return group(box(0.36, 0.26, 0.3, C.cardboard, 0, -0.06, 0), box(0.37, 0.03, 0.06, "#c99f6a", 0, 0.075, 0));
    default:
      // 자루·카트·휠체어·이불처럼 모양이 손 위치에 따라 바뀌는 물건은 3D 보기에서 따로 그린다
      return new THREE.Group();
  }
}

// 바닥 분위기
export function buildRoom(room: Room): THREE.Group {
  const g = new THREE.Group();
  const color = { home: "#efe4d4", factory: "#dfe3e9", hospital: "#e3f2ef", studio: "#eef1f6" }[room];
  const floor = new THREE.Mesh(new THREE.CircleGeometry(4.5, 64), mat(color, { roughness: 0.9 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  g.add(floor);
  if (room === "factory") {
    // 안전 통로 노란 선
    for (const x of [-1.6, 1.6]) {
      const line = box(0.08, 0.005, 6, C.yellow, x, 0.003, 0);
      line.castShadow = false;
      g.add(line);
    }
  }
  if (room === "home") {
    for (let i = -6; i <= 6; i++) {
      const plank = box(0.005, 0.002, 8, "#e2d3bd", i * 0.6, 0.002, 0);
      plank.castShadow = false;
      g.add(plank);
    }
  }
  if (room === "hospital" || room === "studio") {
    const grid = new THREE.GridHelper(8, 16, room === "hospital" ? "#c4e3dd" : "#d6dce8", room === "hospital" ? "#d4ebe6" : "#e2e7f0");
    grid.position.y = 0.002;
    g.add(grid);
  }
  return g;
}
