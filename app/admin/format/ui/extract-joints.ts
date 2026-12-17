// 운영자 브라우저에서 MediaPipe로 원본 영상의 장면별 관절 좌표를 뽑는다 (AI 자동 정형화)

import "client-only";
import { buildJointData, type FormatResult, type WorldPoint } from "@/lib/formatting";
import { loadLandmarker, openVideo, seek } from "@/lib/pose-landmarker";
import { pickActor, type Pose } from "@/lib/video-check";

export { PoseModelError } from "@/lib/pose-landmarker";

// 1초에 15장면, 최대 900장면 (60초 영상 기준)
const FRAMES_PER_SEC = 15;
const MAX_FRAMES = 900;
// 사람을 찾은 장면이 이 비율보다 적으면 결과를 믿기 어려워 저장하지 않는다
const MIN_FOUND_RATIO = 0.5;

// AI ① 모션 벡터 추출기의 단계 (화면의 진행 단계 표시와 순서가 같다). 마지막 "저장"은 카드에서 한다
export const EXTRACT_STAGES = [
  { title: "원본 영상 불러오기", detail: "보관함의 영상을 내 브라우저로 가져와요" },
  { title: "AI 포즈 모델 준비", detail: "MediaPipe 포즈 인식 모델을 불러와요" },
  { title: "관절 벡터 추출", detail: "1초에 15장면씩, 장면마다 관절 33개의 x·y·z를 뽑아요" },
  { title: "정리·표준화", detail: "주인공 고르기 · 빈 장면 채우기 · 떨림 줄이기 · 바닥 맞추기" },
  { title: "저장", detail: "관절 벡터를 저장하고 로봇 데이터 변환 대기로 넘겨요" },
] as const;

// onStage(단계 번호, 그 단계 진행률 0~1)
export async function extractJoints(
  videoUrl: string,
  onStage: (stage: number, ratio: number) => void,
): Promise<FormatResult> {
  // 보관함의 영상을 내려받아 브라우저 안에서만 연다
  onStage(0, 0);
  const response = await fetch(videoUrl);
  if (!response.ok) throw new Error("원본 영상을 불러오지 못했어요. 화면을 새로 고친 뒤 다시 실행해 주세요.");
  const { video, close } = await openVideo(await response.blob());
  try {
    const duration = video.duration;
    if (!Number.isFinite(duration) || duration <= 0) throw new Error("영상 길이를 읽지 못했어요.");
    onStage(1, 0);
    const landmarker = await loadLandmarker();
    onStage(2, 0);
    const count = Math.min(MAX_FRAMES, Math.max(1, Math.round(duration * FRAMES_PER_SEC)));

    // 장면마다 찾은 사람들의 화면 위치(사람 고르기용)와 실제 공간 좌표(정형화용)를 함께 모은다
    const frames: Pose[][] = [];
    const worldOf = new Map<Pose, WorldPoint[]>();
    for (let i = 0; i < count; i++) {
      await seek(video, ((i + 0.5) / count) * duration);
      const result = landmarker.detect(video);
      const poses = result.landmarks.map((lm, k) => {
        const pose: Pose = lm.map((p) => ({ x: p.x, y: p.y, visibility: p.visibility }));
        const world = result.worldLandmarks[k];
        // 실제 공간 좌표에 화면에서 잰 관절별 추정 신뢰도를 함께 담는다
        if (world) worldOf.set(pose, world.map((p, j) => ({ x: p.x, y: p.y, z: p.z, visibility: lm[j]?.visibility })));
        return pose;
      });
      frames.push(poses);
      onStage(2, (i + 1) / count);
    }
    onStage(3, 0);

    // 여러 명이면 가장 크게 움직이는 사람의 관절만 쓴다 (PRD 5번)
    const actor = pickActor(frames).map((pose) => (pose ? (worldOf.get(pose) ?? null) : null));
    const result = buildJointData(actor, count / duration);
    if (!result || result.foundRatio < MIN_FOUND_RATIO) {
      throw new Error("영상에서 동작하는 사람을 충분히 찾지 못해 정형화할 수 없어요.");
    }
    return result;
  } finally {
    close();
  }
}
