// 브라우저 안에서 MediaPipe로 영상 속 관절을 찾아 촬영 기준을 검사한다.
// 영상은 외부 AI 서비스로 나가지 않는다 (PRD 7번). 판정 규칙 자체는 lib/video-check.ts에 있다.

import "client-only";
import { loadLandmarker, openVideo, seek } from "@/lib/pose-landmarker";
import {
  checkDuration,
  judgeVideo,
  summarizePoses,
  type CheckResult,
  type Pose,
  type PoseSummary,
} from "@/lib/video-check";

export { PoseModelError } from "@/lib/pose-landmarker";

// 검사할 장면 수: 1초에 3장면, 최대 90장면
const FRAMES_PER_SEC = 3;
const MAX_FRAMES = 90;

// 검사 결과: 판정(통과 여부와 이유)과, 서버에 기록할 때 다시 확인하는 측정값
export type VideoCheck = { result: CheckResult; check: { durationSec: number } & PoseSummary };

// 영상을 검사한다. onProgress로 0~1 진행률을 알려 준다.
// MediaPipe를 불러오지 못하면 PoseModelError를 던진다.
export async function checkVideo(file: File, onProgress: (ratio: number) => void): Promise<VideoCheck> {
  const { video, close } = await openVideo(file);
  try {
    const durationSec = video.duration;
    // 길이부터 맞지 않으면 관절 인식까지 갈 필요 없이 바로 알려 준다
    const durationReason = checkDuration(durationSec);
    if (durationReason) {
      return {
        result: { passed: false, reasons: [durationReason] },
        check: { durationSec, personFound: false, fullBodyRatio: 0, confidence: 0 },
      };
    }

    const landmarker = await loadLandmarker();
    const count = Math.min(MAX_FRAMES, Math.max(1, Math.round(durationSec * FRAMES_PER_SEC)));
    const frames: Pose[][] = [];
    for (let i = 0; i < count; i++) {
      // 영상 전체에 고르게 퍼진 장면을 뽑는다
      await seek(video, ((i + 0.5) / count) * durationSec);
      const result = landmarker.detect(video);
      frames.push(result.landmarks.map((pose) => pose.map((p) => ({ x: p.x, y: p.y, visibility: p.visibility }))));
      onProgress((i + 1) / count);
    }
    const check = { durationSec, ...summarizePoses(frames) };
    return { result: judgeVideo(check), check };
  } finally {
    close();
  }
}
