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
      className="flex max-w-md flex-col gap-3 rounded-xl border border-zinc-200 p-6 dark:border-zinc-800"
    >
      <p className="font-semibold">운영자 비밀번호를 넣어 주세요</p>
      <p className="text-sm text-zinc-600 dark:text-zinc-400">
        원본 영상과 판매 정보를 지키기 위해, 비밀번호를 아는 운영자만 이 화면을 쓸 수 있어요.
      </p>
      <input
        type="password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        autoComplete="current-password"
        aria-label="운영자 비밀번호"
        className="rounded-lg border border-zinc-300 bg-white px-4 py-2 text-zinc-900 outline-none focus:border-blue-600"
      />
      <button
        type="submit"
        disabled={pending || password === ""}
        className="self-start rounded-lg bg-blue-600 px-4 py-2 font-medium text-white hover:bg-blue-700 disabled:opacity-60"
      >
        {pending ? "확인 중…" : "들어가기"}
      </button>
      {message && (
        <p role="alert" className="text-sm text-red-600">
          {message}
        </p>
      )}
    </form>
  );
}
