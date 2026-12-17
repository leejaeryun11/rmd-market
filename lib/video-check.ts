// 촬영 기준 검사 규칙 (PRD 5번 must 1). 브라우저와 서버가 같이 쓰는 순수 계산만 둔다.
// MediaPipe를 부르는 부분은 app/provider/upload/ui/pose-check.ts에 있다.

export const VIDEO_RULES = {
  maxBytes: 100 * 1024 * 1024, // 100MB 이하
  minSec: 5, // 5초 이상
  maxSec: 60, // 60초 이하
  minFullBodyRatio: 0.9, // 전신이 90% 이상 보여야 한다
  minConfidence: 0.8, // 확신도 80% 미만이면 애매한 것으로 보고 통과시키지 않는다
} as const;

// 받는 파일 형식: 확장자 → 보관함에 저장할 때 쓰는 형식 이름
const ALLOWED_TYPES: Record<string, string> = {
  mp4: "video/mp4",
  mov: "video/quicktime",
};

export function fileExtension(name: string): string {
  const dot = name.lastIndexOf(".");
  return dot < 0 ? "" : name.slice(dot + 1).toLowerCase();
}

// 확장자로 저장 형식을 정한다. 받지 않는 형식이면 null
export function videoMimeType(name: string): string | null {
  return ALLOWED_TYPES[fileExtension(name)] ?? null;
}

// 파일 형식과 크기 검사. 걸린 이유 목록을 돌려준다 (비어 있으면 통과)
export function checkVideoFile(file: { name: string; size: number }): string[] {
  const reasons: string[] = [];
  if (!videoMimeType(file.name)) {
    const ext = fileExtension(file.name);
    reasons.push(`${ext ? `.${ext} 파일은` : "이 파일은"} 받지 않아요. mp4 또는 mov 파일만 올릴 수 있어요.`);
  }
  if (file.size > VIDEO_RULES.maxBytes) {
    const mb = Math.ceil(file.size / 1024 / 1024);
    reasons.push(`파일이 ${mb}MB예요. 100MB 이하만 올릴 수 있어요.`);
  }
  if (file.size === 0) reasons.push("빈 파일이에요. 영상을 다시 골라 주세요.");
  return reasons;
}

// 영상 길이 검사. 걸리면 이유, 통과면 null
export function checkDuration(durationSec: number): string | null {
  if (!Number.isFinite(durationSec) || durationSec <= 0) {
    return "영상 길이를 읽지 못했어요. 다른 영상으로 다시 올려 주세요.";
  }
  const sec = Math.round(durationSec * 10) / 10;
  if (durationSec < VIDEO_RULES.minSec) return `영상이 ${sec}초예요. 5초 이상이어야 해요.`;
  if (durationSec > VIDEO_RULES.maxSec) return `영상이 ${sec}초예요. 60초 이하여야 해요.`;
  return null;
}

// ---- 관절 인식 결과 분석 ----

// MediaPipe가 찾은 관절 하나 (x, y는 화면 비율 0~1, visibility는 인식 점수 0~1)
export type Landmark = { x: number; y: number; visibility: number };
// 한 사람의 관절 33개
export type Pose = Landmark[];

// 전신 판단에 쓰는 관절: 코, 양 어깨, 양 엉덩이, 양 무릎, 양 발목 (머리부터 발끝까지)
const FULL_BODY_JOINTS = [0, 11, 12, 23, 24, 25, 26, 27, 28];
const VISIBLE_SCORE = 0.5;

// 이 자세에서 머리부터 발끝까지 화면 안에 보이는지
export function isFullBody(pose: Pose): boolean {
  return FULL_BODY_JOINTS.every((i) => {
    const p = pose[i];
    return p && p.visibility >= VISIBLE_SCORE && p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1;
  });
}

// 몸통 중심 (양 어깨와 양 엉덩이의 가운데). 같은 사람을 장면끼리 이어 붙일 때 쓴다
function center(pose: Pose): { x: number; y: number } {
  const ids = [11, 12, 23, 24];
  const x = ids.reduce((s, i) => s + (pose[i]?.x ?? 0), 0) / ids.length;
  const y = ids.reduce((s, i) => s + (pose[i]?.y ?? 0), 0) / ids.length;
  return { x, y };
}

// 두 자세 사이에 관절이 평균 얼마나 움직였는지
function poseMovement(a: Pose, b: Pose): number {
  const n = Math.min(a.length, b.length);
  if (n === 0) return 0;
  let sum = 0;
  for (let i = 0; i < n; i++) sum += Math.hypot(a[i].x - b[i].x, a[i].y - b[i].y);
  return sum / n;
}

// 같은 사람으로 이어 붙일 수 있는 몸통 중심 거리 (화면 폭의 25%)
const SAME_PERSON_DISTANCE = 0.25;

// 여러 명이 나오면 가장 크게 움직이는 사람을 동작하는 사람으로 고른다 (PRD 5번).
// frames: 장면마다 찾은 사람들의 자세. 돌려주는 값: 장면마다 그 사람의 자세 (안 보이면 null)
export function pickActor(frames: Pose[][]): (Pose | null)[] {
  type Track = { poses: (Pose | null)[]; last: Pose; lastIndex: number; movement: number; count: number };
  const tracks: Track[] = [];

  frames.forEach((poses, f) => {
    const used = new Set<Track>();
    for (const pose of poses) {
      const c = center(pose);
      // 바로 앞 장면들에서 몸통 중심이 가장 가까운 사람에게 이어 붙인다
      let best: Track | null = null;
      let bestDist = SAME_PERSON_DISTANCE;
      for (const t of tracks) {
        if (used.has(t) || t.lastIndex >= f) continue;
        const lc = center(t.last);
        const d = Math.hypot(c.x - lc.x, c.y - lc.y);
        if (d < bestDist) {
          best = t;
          bestDist = d;
        }
      }
      if (best) {
        best.movement += poseMovement(best.last, pose);
        best.last = pose;
        best.lastIndex = f;
        best.count += 1;
        best.poses[f] = pose;
        used.add(best);
      } else {
        const t: Track = { poses: Array(frames.length).fill(null), last: pose, lastIndex: f, movement: 0, count: 1 };
        t.poses[f] = pose;
        tracks.push(t);
        used.add(t);
      }
    }
  });

  if (tracks.length === 0) return Array(frames.length).fill(null);
  // 잠깐 스쳐 간 사람은 빼고(가장 오래 나온 사람의 30% 미만), 남은 사람 중 가장 크게 움직인 사람
  const maxCount = Math.max(...tracks.map((t) => t.count));
  const candidates = tracks.filter((t) => t.count >= maxCount * 0.3);
  candidates.sort((a, b) => b.movement - a.movement || b.count - a.count);
  return candidates[0].poses;
}

export type PoseSummary = {
  personFound: boolean;
  fullBodyRatio: number; // 검사한 장면 중 전신이 보인 비율 (0~1)
  confidence: number; // 관절 인식 점수 평균 (0~1). 사람이 안 보인 장면은 0점
};

// 장면별 인식 결과를 전신 비율과 확신도로 요약한다
export function summarizePoses(frames: Pose[][]): PoseSummary {
  const actor = pickActor(frames);
  const total = actor.length;
  if (total === 0 || actor.every((p) => p === null)) {
    return { personFound: false, fullBodyRatio: 0, confidence: 0 };
  }
  let fullBody = 0;
  let scoreSum = 0;
  for (const pose of actor) {
    if (!pose) continue;
    if (isFullBody(pose)) fullBody += 1;
    scoreSum += pose.reduce((s, p) => s + p.visibility, 0) / pose.length;
  }
  return { personFound: true, fullBodyRatio: fullBody / total, confidence: scoreSum / total };
}

export type CheckResult = { passed: boolean; reasons: string[] };

function percent(v: number): string {
  return `${Math.round(v * 100)}%`;
}

// 최종 판정: 통과하지 못하면 걸린 기준을 1개 이상 구체적으로 알려 준다 (PRD 5번)
export function judgeVideo(input: { durationSec: number } & PoseSummary): CheckResult {
  const reasons: string[] = [];
  const durationReason = checkDuration(input.durationSec);
  if (durationReason) reasons.push(durationReason);

  if (!input.personFound) {
    reasons.push("영상에서 사람을 찾지 못했어요. 동작하는 사람이 화면에 크게 나오게 찍어 주세요.");
  } else {
    if (input.fullBodyRatio < VIDEO_RULES.minFullBodyRatio) {
      reasons.push(
        `머리부터 발끝까지 전신이 보인 시간이 ${percent(input.fullBodyRatio)}예요. 90% 이상 보여야 해요. 조금 더 멀리서 찍어 주세요.`,
      );
    }
    if (input.confidence < VIDEO_RULES.minConfidence) {
      reasons.push(
        `관절 인식 확신도가 ${percent(input.confidence)}라 판단이 애매해요. 80% 이상이어야 해요. 밝은 곳에서 몸이 가려지지 않게 찍어 주세요.`,
      );
    }
  }
  return { passed: reasons.length === 0, reasons };
}
