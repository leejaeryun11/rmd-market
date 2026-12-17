"use client";

// 영상 올리기 입력 칸과 진행 상태: 파일 확인 → 브라우저에서 촬영 기준 검사 → 통과하면 보관함에 올리고 기록

import { useState, type FormEvent } from "react";
import { useCurrentUser } from "@/lib/current-user";
import { checkVideoFile, videoMimeType } from "@/lib/video-check";
import { registerUpload, requestUploadUrl } from "../actions";
import { checkVideo, PoseModelError, type VideoCheck } from "./pose-check";

type Phase =
  | { kind: "idle" }
  | { kind: "checking"; progress: number }
  | { kind: "failed"; reasons: string[] }
  | { kind: "retry" } // MediaPipe를 불러오지 못함
  | { kind: "uploading"; progress: number }
  | { kind: "error"; message: string }
  | { kind: "done" };

const RETRY_MESSAGE = "잠시 후 다시 올려 주세요";

// 업로드 주소로 파일을 직접 올린다 (진행률을 보여 주려고 XMLHttpRequest 사용)
function uploadFile(signedUrl: string, file: File, onProgress: (ratio: number) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const type = videoMimeType(file.name) ?? file.type;
    const body = new FormData();
    body.append("cacheControl", "3600");
    body.append("", new File([file], file.name, { type }));
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", signedUrl);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(e.loaded / e.total);
    };
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`HTTP ${xhr.status}`)));
    xhr.onerror = () => reject(new Error("네트워크 오류"));
    xhr.send(body);
  });
}

export default function UploadForm() {
  const { user } = useCurrentUser();
  const [file, setFile] = useState<File | null>(null);
  const [fileReasons, setFileReasons] = useState<string[]>([]);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [phase, setPhase] = useState<Phase>({ kind: "idle" });

  const busy = phase.kind === "checking" || phase.kind === "uploading";

  function onFileChange(f: File | null) {
    setFile(f);
    setPhase({ kind: "idle" });
    setFileReasons(f ? checkVideoFile(f) : []);
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!file || fileReasons.length > 0 || busy) return;

    // 1) 브라우저에서 촬영 기준 검사
    setPhase({ kind: "checking", progress: 0 });
    let summary: VideoCheck;
    try {
      summary = await checkVideo(file, (p) => setPhase({ kind: "checking", progress: p }));
    } catch (err) {
      if (err instanceof PoseModelError) {
        console.error("MediaPipe 불러오기 실패:", err.message);
        setPhase({ kind: "retry" });
      } else {
        setPhase({ kind: "failed", reasons: [err instanceof Error ? err.message : String(err)] });
      }
      return;
    }
    const result = summary.result;
    if (!result.passed) {
      setPhase({ kind: "failed", reasons: result.reasons });
      return;
    }

    // 2) 통과한 영상만 비공개 보관함에 올린다
    setPhase({ kind: "uploading", progress: 0 });
    const ticket = await requestUploadUrl({ name: file.name, size: file.size });
    if (!ticket.ok) {
      setPhase({ kind: "error", message: ticket.message });
      return;
    }
    try {
      await uploadFile(ticket.signedUrl, file, (p) => setPhase({ kind: "uploading", progress: p }));
    } catch (err) {
      console.error("영상 올리기 실패:", err);
      setPhase({ kind: "error", message: "영상을 올리지 못했어요. 잠시 후 다시 올려 주세요." });
      return;
    }

    // 3) "검사 통과" 상태로 기록
    const saved = await registerUpload({
      path: ticket.path,
      name,
      description,
      providerName: user?.name ?? "",
      check: summary.check,
    });
    if (!saved.ok) {
      setPhase({ kind: "error", message: saved.message });
      return;
    }
    setPhase({ kind: "done" });
  }

  function reset() {
    setFile(null);
    setFileReasons([]);
    setName("");
    setDescription("");
    setPhase({ kind: "idle" });
  }

  if (phase.kind === "done") {
    return (
      <section className="flex flex-col items-start gap-3 rounded-xl border border-green-300 bg-green-50 p-6 dark:border-green-800 dark:bg-green-950">
        <p className="text-lg font-bold text-green-700 dark:text-green-300">통과 · 올리기 완료</p>
        <p className="text-sm text-zinc-700 dark:text-zinc-300">
          &ldquo;{name}&rdquo; 영상이 촬영 기준 검사를 통과해 보관함에 올라갔어요. 운영자가 검수한 뒤 판매 등록해요.
        </p>
        <button
          type="button"
          onClick={reset}
          className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
        >
          다른 영상 올리기
        </button>
      </section>
    );
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-5">
      <label className="flex flex-col gap-2">
        <span className="font-semibold">영상 파일</span>
        <input
          type="file"
          accept=".mp4,.mov,video/mp4,video/quicktime"
          disabled={busy}
          onChange={(e) => onFileChange(e.target.files?.[0] ?? null)}
          className="text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-zinc-100 file:px-4 file:py-2 file:text-sm file:font-medium hover:file:bg-zinc-200 dark:file:bg-zinc-800"
        />
        {fileReasons.length > 0 && (
          <ul className="flex flex-col gap-1 text-sm text-red-600" role="alert">
            {fileReasons.map((r) => (
              <li key={r}>• {r}</li>
            ))}
          </ul>
        )}
      </label>

      <label className="flex flex-col gap-2">
        <span className="font-semibold">동작 이름</span>
        <input
          required
          maxLength={50}
          value={name}
          disabled={busy}
          onChange={(e) => setName(e.target.value)}
          placeholder="예: 컵 집기"
          className="rounded-lg border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900"
        />
      </label>

      <label className="flex flex-col gap-2">
        <span className="font-semibold">동작 설명</span>
        <textarea
          required
          maxLength={500}
          rows={3}
          value={description}
          disabled={busy}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="예: 탁자 위의 컵을 오른손으로 집어 들어 올리는 동작"
          className="rounded-lg border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900"
        />
      </label>

      <button
        type="submit"
        disabled={!file || fileReasons.length > 0 || busy}
        className="self-start rounded-lg bg-blue-600 px-5 py-2.5 font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-zinc-300 dark:disabled:bg-zinc-700"
      >
        검사하고 올리기
      </button>

      <Status phase={phase} />
    </form>
  );
}

function ProgressBar({ label, progress }: { label: string; progress: number }) {
  const pct = Math.round(progress * 100);
  return (
    <div className="flex flex-col gap-2" aria-live="polite">
      <span className="text-sm text-zinc-600 dark:text-zinc-400">
        {label} {pct}%
      </span>
      <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
        <div className="h-full bg-blue-600 transition-all" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function Status({ phase }: { phase: Phase }) {
  switch (phase.kind) {
    case "checking":
      return (
        <ProgressBar
          label={phase.progress === 0 ? "AI 검사 준비 중… (처음에는 10초쯤 걸려요)" : "촬영 기준 검사 중…"}
          progress={phase.progress}
        />
      );
    case "uploading":
      return <ProgressBar label="통과! 보관함에 올리는 중…" progress={phase.progress} />;
    case "failed":
      return (
        <section role="alert" className="flex flex-col gap-2 rounded-xl border border-red-300 bg-red-50 p-5 dark:border-red-800 dark:bg-red-950">
          <p className="text-lg font-bold text-red-700 dark:text-red-300">통과 못 함</p>
          <ul className="flex flex-col gap-1 text-sm text-red-800 dark:text-red-200">
            {phase.reasons.map((r) => (
              <li key={r}>• {r}</li>
            ))}
          </ul>
          <p className="text-xs text-zinc-500">기준에 맞게 다시 찍어 올려 주세요. 영상은 보관함에 올라가지 않았어요.</p>
        </section>
      );
    case "retry":
      return (
        <p role="alert" className="rounded-xl border border-amber-300 bg-amber-50 p-5 font-medium text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">
          AI 검사 도구를 불러오지 못했어요. {RETRY_MESSAGE}. 영상은 받지 않았어요.
        </p>
      );
    case "error":
      return (
        <p role="alert" className="rounded-xl border border-red-300 bg-red-50 p-5 text-red-700 dark:border-red-800 dark:bg-red-950 dark:text-red-300">
          {phase.message}
        </p>
      );
    default:
      return null;
  }
}
