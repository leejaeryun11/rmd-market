"use client";

// 역할별 화면의 문지기: 그 역할을 고른 사람에게만 내용을 보여 준다.
// 화면 안내용이다. 운영자·구매자 데이터는 서버가 로그인 표로 따로 확인한다 (lib/server/role.ts).

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { ROLE_INFO, type Role } from "@/lib/roles";
import { syncRoleCookie, useCurrentUser } from "@/lib/current-user";

export default function RoleGate({ role, children }: { role: Role; children: ReactNode }) {
  const { user, ready } = useCurrentUser();
  const router = useRouter();

  // 서버가 역할을 확인할 수 있게 쿠키를 맞추고, 바뀌었으면 서버 데이터를 다시 받아 온다
  useEffect(() => {
    if (user && syncRoleCookie(user)) router.refresh();
  }, [user, router]);

  if (!ready) {
    return <p className="text-slate-600">불러오는 중…</p>;
  }

  if (!user || user.role !== role) {
    return (
      <div className="glass flex flex-col items-start gap-4 rounded-xl p-6">
        <p>
          이 화면은 <strong>{ROLE_INFO[role].label}</strong> 역할로 들어와야 볼 수 있어요.
        </p>
        <Link
          href={role === "provider" ? "/" : "/login"}
          className="rounded-lg btn-neon px-4 py-2 text-sm font-medium text-white"
        >
          {role === "provider" ? "이름 넣고 시작하기" : "로그인하러 가기"}
        </Link>
      </div>
    );
  }

  return <>{children}</>;
}
