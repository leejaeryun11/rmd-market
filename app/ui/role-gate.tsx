"use client";

// 역할별 화면의 문지기: 그 역할을 고른 사람에게만 내용을 보여 준다.
// 로그인이 없는 실습용이라 보안 장치가 아니라 안내용이다.

import Link from "next/link";
import type { ReactNode } from "react";
import { ROLE_INFO, type Role } from "@/lib/roles";
import { useCurrentUser } from "@/lib/current-user";

export default function RoleGate({ role, children }: { role: Role; children: ReactNode }) {
  const { user, ready } = useCurrentUser();

  if (!ready) {
    return <p className="text-zinc-500">불러오는 중…</p>;
  }

  if (!user || user.role !== role) {
    return (
      <div className="flex flex-col items-start gap-4 rounded-xl border border-zinc-200 p-6 dark:border-zinc-800">
        <p>
          이 화면은 <strong>{ROLE_INFO[role].label}</strong> 역할로 들어와야 볼 수 있어요.
        </p>
        <Link
          href="/"
          className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
        >
          역할 고르러 가기
        </Link>
      </div>
    );
  }

  return <>{children}</>;
}
