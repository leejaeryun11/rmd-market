"use client";

// 첫 화면의 역할 선택 상자: 이름을 넣고 역할을 고르면 그 역할의 첫 화면으로 이동한다

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ROLE_INFO, type Role } from "@/lib/roles";
import { saveUser } from "@/lib/current-user";

const ROLES: Role[] = ["provider", "buyer", "admin"];
// 역할마다 다른 네온 색 (참고 화면처럼 카드마다 색을 달리한다)
const ROLE_ACCENT: Record<Role, string> = { provider: "accent-violet", buyer: "accent-cyan", admin: "accent-green" };

export default function RoleSelect() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [error, setError] = useState("");

  function choose(role: Role) {
    const trimmed = name.trim();
    if (trimmed === "") {
      setError("이름을 먼저 입력해 주세요.");
      return;
    }
    saveUser({ role, name: trimmed });
    router.push(ROLE_INFO[role].path);
  }

  return (
    <div className="flex flex-col gap-6">
      <label className="flex flex-col gap-2">
        <span className="text-sm font-medium">이름</span>
        <input
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setError("");
          }}
          placeholder="예: 홍길동"
          maxLength={30}
          className="rounded-lg input-glass px-4 py-3 text-base outline-none"
        />
        {error && <span className="text-sm text-rose-300">{error}</span>}
      </label>

      <div className="grid gap-4 sm:grid-cols-3">
        {ROLES.map((role) => (
          <button
            key={role}
            type="button"
            onClick={() => choose(role)}
            className={`glass neon-top neon-hover ${ROLE_ACCENT[role]} flex flex-col gap-2 rounded-xl p-5 text-left text-slate-50`}
          >
            <span className="eyebrow">{role}</span>
            <span className="text-lg font-semibold">{ROLE_INFO[role].label}</span>
            <span className="text-sm text-slate-300">{ROLE_INFO[role].description}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
