"use client";

// 아이디·비밀번호 입력란. 로그인하면 역할을 화면에도 저장하고 그 역할의 첫 화면으로 이동한다

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ROLE_INFO } from "@/lib/roles";
import { saveUser } from "@/lib/current-user";
import { login } from "../actions";

export default function LoginForm() {
  const router = useRouter();
  const [id, setId] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setMessage(null);
    const result = await login(id, password);
    setPending(false);
    if (!result.ok) {
      setMessage(result.message);
      return;
    }
    saveUser({ role: result.role, name: result.displayName });
    router.push(ROLE_INFO[result.role].path);
  }

  return (
    <form onSubmit={submit} className="glass neon-top accent-cyan flex flex-col gap-4 rounded-2xl p-6">
      <label className="flex flex-col gap-2">
        <span className="text-sm font-medium">아이디</span>
        <input
          value={id}
          onChange={(e) => setId(e.target.value)}
          autoComplete="username"
          className="rounded-lg input-glass px-4 py-3 outline-none"
        />
      </label>
      <label className="flex flex-col gap-2">
        <span className="text-sm font-medium">비밀번호</span>
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="current-password"
          className="rounded-lg input-glass px-4 py-3 outline-none"
        />
      </label>
      <button
        type="submit"
        disabled={pending || id.trim() === "" || password === ""}
        className="rounded-lg btn-neon px-4 py-3 font-semibold text-white disabled:opacity-50"
      >
        {pending ? "확인 중…" : "로그인"}
      </button>
      {message && (
        <p role="alert" className="text-sm text-rose-700">
          {message}
        </p>
      )}
    </form>
  );
}
