"use client";

// 첫 화면의 역할 선택 상자: 이름을 넣고 역할을 고르면 그 역할의 첫 화면으로 이동한다

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ROLE_INFO, type Role } from "@/lib/roles";
import { saveUser } from "@/lib/current-user";

const ROLES: Role[] = ["provider", "buyer", "admin"];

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
          className="rounded-lg border border-zinc-300 bg-white px-4 py-3 text-base text-zinc-900 outline-none focus:border-blue-600"
        />
        {error && <span className="text-sm text-red-600">{error}</span>}
      </label>

      <div className="grid gap-4 sm:grid-cols-3">
        {ROLES.map((role) => (
          <button
            key={role}
            type="button"
            onClick={() => choose(role)}
            className="flex flex-col gap-2 rounded-xl border border-zinc-200 bg-white p-5 text-left text-zinc-900 transition hover:border-blue-600 hover:shadow-md"
          >
            <span className="text-lg font-semibold">{ROLE_INFO[role].label}</span>
            <span className="text-sm text-zinc-600">{ROLE_INFO[role].description}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
