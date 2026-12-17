"use client";

// 구매 버튼: 실제 결제 없이 "구매 완료"를 표시하고 관절 데이터 파일을 내려받는다 (PRD 6번)

import Link from "next/link";
import { useState } from "react";

export default function BuyButton({ motionId, motionName }: { motionId: string; motionName: string }) {
  const [state, setState] = useState<"idle" | "loading" | "done" | "error" | "login">("idle");

  async function buy() {
    setState("loading");
    try {
      const res = await fetch(`/api/motions/${motionId}/download`);
      if (res.status === 401) {
        setState("login");
        return;
      }
      if (!res.ok) throw new Error(String(res.status));
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${motionName}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setState("done");
    } catch {
      setState("error");
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        onClick={buy}
        disabled={state === "loading"}
        className="rounded-lg btn-neon px-5 py-3 font-semibold text-white disabled:opacity-60"
      >
        {state === "loading" ? "처리 중…" : state === "done" ? "다시 내려받기" : "구매하기"}
      </button>
      {state === "done" && (
        <p role="status" className="font-semibold text-emerald-300">
          구매 완료! 동작 데이터 파일({motionName}.json)을 내려받았어요.
        </p>
      )}
      {state === "login" && (
        <p role="alert" className="text-rose-300">
          로그인이 끝났어요.{" "}
          <Link href="/login" className="underline">
            구매자로 다시 로그인
          </Link>
          해 주세요.
        </p>
      )}
      {state === "error" && (
        <p role="alert" className="text-rose-300">구매하지 못했어요. 잠시 후 다시 시도해 주세요.</p>
      )}
      <p className="text-xs text-slate-400">실습용이라 실제 결제는 되지 않아요.</p>
    </div>
  );
}
