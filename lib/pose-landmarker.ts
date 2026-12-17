// 브라우저에서 MediaPipe 자세 인식기를 불러오고, 영상 장면을 하나씩 꺼내는 공통 도구.
// 영상 제공자의 촬영 기준 검사(작업 7)와 운영자의 AI 정형화(작업 9)가 함께 쓴다.
// 영상은 브라우저 안에서만 처리하고 외부 AI 서비스로 보내지 않는다 (PRD 7번).

import "client-only";
import { FilesetResolver, PoseLandmarker } from "@mediapipe/tasks-vision";

// 설치한 MediaPipe 버전과 같은 버전의 실행 파일, 그리고 구글이 공개한 자세 인식 모델
const WASM_URL = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.35/wasm";
const MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/latest/pose_landmarker_full.task";
const LOAD_TIMEOUT_MS = 30_000;
// 한 화면에서 찾을 최대 인원
const MAX_PEOPLE = 4;

// MediaPipe를 불러오지 못했을 때 쓰는 오류 (화면에서 "잠시 후 다시 …"로 안내)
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
export function loadLandmarker(): Promise<PoseLandmarker> {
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
export function openVideo(file: Blob): Promise<{ video: HTMLVideoElement; close: () => void }> {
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

// 영상을 원하는 시각(초)으로 옮기고, 그 장면이 준비될 때까지 기다린다
export function seek(video: HTMLVideoElement, time: number): Promise<void> {
  return new Promise((resolve) => {
    video.onseeked = () => resolve();
    video.currentTime = time;
  });
}
