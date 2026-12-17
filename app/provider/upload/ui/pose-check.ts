// 브라우저 안에서 MediaPipe로 영상 속 관절을 찾아 촬영 기준을 검사한다.
// 영상은 외부 AI 서비스로 나가지 않는다 (PRD 7번). 판정 규칙 자체는 lib/video-check.ts에 있다.

import "client-only";
import { FilesetResolver, PoseLandmarker } from "@mediapipe/tasks-vision";
import {
  checkDuration,
  judgeVideo,
  summarizePoses,
  type CheckResult,
  type Pose,
  type PoseSummary,
} from "@/lib/video-check";

// 설치한 MediaPipe 버전과 같은 버전의 실행 파일, 그리고 구글이 공개한 자세 인식 모델
const WASM_URL = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.35/wasm";
const MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/latest/pose_landmarker_full.task";
const LOAD_TIMEOUT_MS = 30_000;

// 검사할 장면 수: 1초에 3장면, 최대 90장면
const FRAMES_PER_SEC = 3;
const MAX_FRAMES = 90;
// 한 화면에서 찾을 최대 인원
const MAX_PEOPLE = 4;

// MediaPipe를 불러오지 못했을 때 쓰는 오류 (화면에서 "잠시 후 다시 올려 주세요"로 안내)
export class PoseModelError extends Error {}

let landmarkerPromise: Promise<PoseLandmarker> | null = null;

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("시간 초과")), ms);
    p.then(
      (v) => {
        clearTimeout(timer);
        resolve(v);
      },
      (e) => {
        clearTimeout(timer);
        reject(e);
      },
    );
  });
}

// 자세 인식기를 한 번만 불러와 재사용한다. 실패하면 다음 시도에서 다시 불러온다
function loadLandmarker(): Promise<PoseLandmarker> {
  if (!landmarkerPromise) {
    landmarkerPromise = withTimeout(
      (async () => {
        const fileset = await FilesetResolver.forVisionTasks(WASM_URL);
        return PoseLandmarker.createFromOptions(fileset, {
          baseOptions: { modelAssetPath: MODEL_URL },
          runningMode: "IMAGE",
          numPoses: MAX_PEOPLE,
        });
      })(),
      LOAD_TIMEOUT_MS,
    ).catch((e) => {
      landmarkerPromise = null;
      throw new PoseModelError(e instanceof Error ? e.message : String(e));
    });
  }
  return landmarkerPromise;
}

// 영상 파일을 화면에 보이지 않는 video 요소로 연다
function openVideo(file: File): Promise<{ video: HTMLVideoElement; close: () => void }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement("video");
    video.muted = true;
    video.playsInline = true;
    video.preload = "auto";
    const close = () => {
      video.removeAttribute("src");
      video.load();
      URL.revokeObjectURL(url);
    };
    video.onloadeddata = () => resolve({ video, close });
    video.onerror = () => {
      close();
      reject(new Error("이 영상은 브라우저에서 열 수 없어요. 휴대폰 기본 카메라로 찍은 mp4로 다시 올려 주세요."));
    };
    video.src = url;
  });
}

function seek(video: HTMLVideoElement, time: number): Promise<void> {
  return new Promise((resolve) => {
    video.onseeked = () => resolve();
    video.currentTime = time;
  });
}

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
