"use client";

// 운영자 비밀번호 입력란: 운영자 표가 없을 때 운영자 화면 대신 보여 준다 (보안 점검 C6)

import { useState } from "react";
import { adminLogin } from "../actions";

export default function AdminLogin() {
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setMessage(null);
    const result = await adminLogin(password);
    setPending(false);
    if (!result.ok) setMessage(result.message);
  }

  return (
    <form
      onSubmit={submit}
      className="glass flex max-w-md flex-col gap-3 rounded-xl p-6"
    >
      <p className="font-semibold">운영자 비밀번호를 넣어 주세요</p>
      <p className="text-sm text-slate-300">
        원본 영상과 판매 정보를 지키기 위해, 비밀번호를 아는 운영자만 이 화면을 쓸 수 있어요.
      </p>
      <input
        type="password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        autoComplete="current-password"
        aria-label="운영자 비밀번호"
        className="rounded-lg input-glass px-4 py-2 outline-none"
      />
      <button
        type="submit"
        disabled={pending || password === ""}
        className="self-start rounded-lg btn-neon px-4 py-2 font-medium text-white disabled:opacity-60"
      >
        {pending ? "확인 중…" : "들어가기"}
      </button>
      {message && (
        <p role="alert" className="text-sm text-rose-300">
          {message}
        </p>
      )}
    </form>
  );
}
