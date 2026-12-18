// 3D 미리보기의 주변 환경과 손에 드는 물건 정의
// 동작 이름·설명의 낱말로 장면을 고르고(sceneKeyFor), 장면마다
//  - room: 바닥 분위기 (가정·공장·병원·스튜디오)
//  - held: 손에 드는 물건과 잡는 방식 (항상 들고 있음 / 집어 올림 / 내려놓음)
//  - props: 주변 물건. 손 위치를 기준으로 자리를 정해 손이 실제로 물건에 닿게 한다
// 서버(어떤 장면인지 고르기)와 브라우저(3D 그리기)가 같이 쓰는 순수 데이터만 둔다.
// 물건 위치는 영상에서 잰 값이 아니라 동작에 맞춰 배치한 가상 환경이다.

import type { Vec3 } from "./joints";
import type { Site } from "./sites";

export type Room = "home" | "factory" | "hospital" | "studio";

export type HeldKind =
  | "cup" | "bowl" | "plate" | "sponge" | "cloth" | "mop" | "vacuum" | "laundry" | "bottle"
  | "wateringCan" | "blanket" | "screwdriver" | "hammer" | "box" | "partBox" | "tape"
  | "medicine" | "thermometer" | "cart" | "wheelchair";

export type PropKind =
  | "table" | "counter" | "sink" | "shelf" | "fridge" | "plant" | "bed" | "workbench" | "conveyor"
  | "lever" | "panel" | "rack" | "door" | "nightstand" | "pallet" | "mat" | "ball" | "rug" | "chair";

// 손 기준 자리: low/far/high = 손이 가장 낮은·먼·높은 장면의 손 위치, avg = 전체 평균
export type Anchor = "low" | "far" | "high" | "avg" | "toeFar" | "origin";

export type HeldRule = {
  kind: HeldKind;
  hand: "left" | "right" | "both";
  // always: 계속 들고 있음 / pickup: 잡는 장면부터 들고, 그전에는 놓여 있음 / place: 내려놓는 장면부터 놓여 있음
  mode: "always" | "pickup" | "place";
  at?: "low" | "far" | "high"; // pickup·place 때 잡는(놓는) 장면을 고르는 기준
};

export type PropRule = {
  kind: PropKind;
  anchor: Anchor;
  hand?: "left" | "right" | "both"; // 어느 손 기준인지 (없으면 양손 가운데)
  // top: 물건 윗면을 기준 높이에 맞춤 (책상 위에 물건이 놓이게) / floor: 바닥에 세움
  place: "top" | "floor";
  offset?: Vec3; // 기준 자리에서 더 옮길 거리 (미터)
  drop?: number; // top일 때 기준보다 얼마나 낮게 (손이 표면 위에 뜨는 만큼)
  rotY?: number;
};

export type SceneSpec = { label: string; room: Room; held?: HeldRule[]; props?: PropRule[] };

export const SCENES: Record<string, SceneSpec> = {
  cup: {
    label: "식탁 위 컵",
    room: "home",
    held: [{ kind: "cup", hand: "right", mode: "pickup", at: "far" }],
    props: [{ kind: "table", anchor: "far", hand: "right", place: "top", drop: 0.05 }],
  },
  dishes: {
    label: "주방 싱크대 설거지",
    room: "home",
    held: [
      { kind: "plate", hand: "left", mode: "always" },
      { kind: "sponge", hand: "right", mode: "always" },
    ],
    props: [{ kind: "sink", anchor: "avg", place: "top", drop: 0.12, offset: [0, 0, 0.12] }],
  },
  wipe: {
    label: "식탁 닦기",
    room: "home",
    held: [{ kind: "cloth", hand: "right", mode: "always" }],
    props: [{ kind: "table", anchor: "low", hand: "right", place: "top", drop: 0.03, offset: [0, 0, 0.1] }],
  },
  shelfBowl: {
    label: "주방 선반",
    room: "home",
    held: [{ kind: "bowl", hand: "both", mode: "place", at: "high" }],
    props: [{ kind: "shelf", anchor: "high", place: "top", drop: 0.06, offset: [0, 0, 0.08] }, { kind: "counter", anchor: "origin", place: "floor", offset: [0.95, 0, 0.35], rotY: -Math.PI / 2 }],
  },
  laundry: {
    label: "빨래 개기",
    room: "home",
    held: [{ kind: "laundry", hand: "both", mode: "always" }],
    props: [{ kind: "table", anchor: "low", place: "top", drop: 0.25, offset: [0, 0, 0.12] }],
  },
  mop: {
    label: "거실 물걸레질",
    room: "home",
    held: [{ kind: "mop", hand: "both", mode: "always" }],
    props: [{ kind: "rug", anchor: "origin", place: "floor", offset: [0, 0, -0.6] }],
  },
  vacuum: {
    label: "거실 청소기",
    room: "home",
    held: [{ kind: "vacuum", hand: "right", mode: "always" }],
    props: [{ kind: "rug", anchor: "origin", place: "floor", offset: [0, 0, 0.6] }],
  },
  fridge: {
    label: "냉장고",
    room: "home",
    held: [{ kind: "bottle", hand: "right", mode: "pickup", at: "far" }],
    props: [{ kind: "fridge", anchor: "far", hand: "right", place: "floor", offset: [0, 0, 0.32] }],
  },
  plant: {
    label: "화분",
    room: "home",
    held: [{ kind: "wateringCan", hand: "right", mode: "always" }],
    props: [{ kind: "plant", anchor: "far", hand: "right", place: "floor", offset: [0, 0, 0.3] }],
  },
  blanket: {
    label: "침대 이불",
    room: "home",
    held: [{ kind: "blanket", hand: "both", mode: "always" }],
    props: [{ kind: "bed", anchor: "origin", place: "floor", offset: [0, 0, 1.25] }],
  },
  door: {
    label: "현관문",
    room: "home",
    props: [{ kind: "door", anchor: "far", hand: "right", place: "floor", offset: [0, 0, 0.02] }],
  },
  screw: {
    label: "조립 작업대",
    room: "factory",
    held: [{ kind: "screwdriver", hand: "right", mode: "always" }],
    props: [{ kind: "workbench", anchor: "avg", place: "top", drop: 0.12, offset: [0, 0, 0.1] }],
  },
  hammer: {
    label: "작업대 망치질",
    room: "factory",
    held: [{ kind: "hammer", hand: "right", mode: "always" }],
    props: [{ kind: "workbench", anchor: "low", hand: "right", place: "top", drop: 0.12, offset: [0, 0, 0.08] }],
  },
  lever: {
    label: "기계 레버",
    room: "factory",
    props: [{ kind: "lever", anchor: "far", hand: "right", place: "floor" }],
  },
  conveyor: {
    label: "컨베이어 라인",
    room: "factory",
    held: [{ kind: "box", hand: "both", mode: "always" }],
    props: [
      { kind: "conveyor", anchor: "avg", place: "top", drop: 0.18, offset: [0.75, 0, 0.35], rotY: Math.PI / 2 },
      { kind: "conveyor", anchor: "avg", place: "top", drop: 0.18, offset: [-0.75, 0, 0.35], rotY: Math.PI / 2 },
    ],
  },
  liftBox: {
    label: "물류 창고",
    room: "factory",
    held: [{ kind: "box", hand: "both", mode: "pickup", at: "low" }],
    props: [{ kind: "pallet", anchor: "origin", place: "floor", offset: [0.9, 0, 0.5] }],
  },
  cart: {
    label: "운반 카트",
    room: "factory",
    held: [{ kind: "cart", hand: "both", mode: "always" }],
  },
  rack: {
    label: "부품 선반",
    room: "factory",
    held: [{ kind: "partBox", hand: "right", mode: "pickup", at: "high" }],
    props: [{ kind: "rack", anchor: "high", hand: "right", place: "top", drop: 0.08, offset: [0, 0, 0.1] }],
  },
  button: {
    label: "제어판",
    room: "factory",
    props: [{ kind: "panel", anchor: "far", hand: "right", place: "floor" }],
  },
  tape: {
    label: "포장대",
    room: "factory",
    held: [{ kind: "tape", hand: "right", mode: "always" }],
    props: [{ kind: "workbench", anchor: "low", place: "top", drop: 0.28, offset: [0, 0, 0.12] }],
  },
  wheelchair: {
    label: "병동 복도",
    room: "hospital",
    held: [{ kind: "wheelchair", hand: "both", mode: "always" }],
  },
  bedSheet: {
    label: "병실 침대",
    room: "hospital",
    props: [{ kind: "bed", anchor: "low", place: "top", drop: 0.05, offset: [0, 0, 0.55] }],
  },
  bedside: {
    label: "병실",
    room: "hospital",
    props: [{ kind: "bed", anchor: "origin", place: "floor", offset: [0, 0, 1.3] }, { kind: "nightstand", anchor: "origin", place: "floor", offset: [0.7, 0, 0.55] }],
  },
  medicine: {
    label: "병실 투약",
    room: "hospital",
    held: [{ kind: "medicine", hand: "right", mode: "always" }],
    props: [{ kind: "bed", anchor: "origin", place: "floor", offset: [0, 0, 1.35] }, { kind: "nightstand", anchor: "origin", place: "floor", offset: [0.7, 0, 0.55] }],
  },
  thermometer: {
    label: "병실 체온 측정",
    room: "hospital",
    held: [{ kind: "thermometer", hand: "right", mode: "always" }],
    props: [{ kind: "bed", anchor: "origin", place: "floor", offset: [0, 0, 1.35] }],
  },
  rehab: {
    label: "재활실",
    room: "hospital",
    props: [{ kind: "mat", anchor: "origin", place: "floor" }],
  },
  hospital: { label: "병원", room: "hospital" },
  kick: {
    label: "운동장",
    room: "studio",
    props: [{ kind: "ball", anchor: "toeFar", place: "floor", offset: [0, 0, 0.1] }],
  },
  gym: { label: "운동 매트", room: "studio", props: [{ kind: "mat", anchor: "origin", place: "floor" }] },
  home: { label: "거실", room: "home" },
  factory: { label: "공장", room: "factory" },
  studio: { label: "스튜디오", room: "studio" },
};

// 먼저 맞는 낱말의 장면을 쓴다 (구체적인 것부터)
const KEYWORDS: [string, string[]][] = [
  ["dishes", ["설거지", "접시 닦", "wash dishes"]],
  ["cup", ["컵", "cup"]],
  ["wipe", ["식탁 닦", "닦기", "wipe"]],
  ["shelfBowl", ["그릇", "bowl"]],
  ["laundry", ["빨래", "laundry"]],
  ["mop", ["걸레", "mop"]],
  ["vacuum", ["청소기", "vacuum"]],
  ["fridge", ["냉장고", "fridge"]],
  ["plant", ["화분", "물 주", "plant"]],
  ["blanket", ["이불", "blanket"]],
  ["door", ["문 열", "door"]],
  ["screw", ["나사", "screw"]],
  ["hammer", ["망치", "hammer"]],
  ["lever", ["레버", "lever"]],
  ["conveyor", ["컨베이어", "conveyor"]],
  ["cart", ["카트", "cart"]],
  ["rack", ["부품", "rack"]],
  ["button", ["버튼", "button"]],
  ["tape", ["테이프", "tape"]],
  ["liftBox", ["상자", "box"]],
  ["wheelchair", ["휠체어", "wheelchair"]],
  ["bedSheet", ["시트", "sheet"]],
  ["medicine", ["약 ", "medicine"]],
  ["thermometer", ["체온", "temperature"]],
  ["bedside", ["일으키", "부축", "patient"]],
  ["rehab", ["재활", "rehab"]],
  ["kick", ["공 차", "kick"]],
  ["gym", ["점프", "jump", "균형", "뛰기", "스쿼트", "squat", "앉았다"]],
];

// 이름에서 먼저 찾고, 없으면 설명까지 본다 (설명의 "약 컵" 같은 낱말에 잘못 걸리지 않게)
export function sceneKeyFor(name: string, description: string, site: Site | null): string {
  for (const text of [`${name} `.toLowerCase(), `${name} ${description} `.toLowerCase()]) {
    for (const [key, words] of KEYWORDS) {
      if (words.some((w) => text.includes(w.toLowerCase()))) return key;
    }
  }
  if (site === "home") return "home";
  if (site === "factory") return "factory";
  if (site === "hospital") return "hospital";
  return "studio";
}

export function getScene(key: string): SceneSpec {
  return SCENES[key] ?? SCENES.studio;
}
