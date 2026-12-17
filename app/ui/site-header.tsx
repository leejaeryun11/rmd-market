"use client";

// 모든 화면 맨 위의 머리글: 서비스 이름, 지금 고른 역할과 이름, 역할 바꾸기 버튼

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ROLE_INFO } from "@/lib/roles";
import { clearUser, useCurrentUser } from "@/lib/current-user";
import { adminLogout } from "@/app/admin/actions";

export default function SiteHeader() {
  const router = useRouter();
  const { user } = useCurrentUser();

  async function changeRole() {
    // 운영자였다면 서버가 준 운영자 표도 지운다 (같은 브라우저를 다른 사람이 쓸 때 대비)
    if (user?.role === "admin") await adminLogout();
    clearUser();
    router.push("/");
  }

  return (
    <header className="sticky top-0 z-20 border-b border-white/10 bg-slate-950/40 backdrop-blur-xl">
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-6 py-4">
        <Link href={user ? ROLE_INFO[user.role].path : "/"} className="text-lg font-bold tracking-[0.15em] text-neon">
          R.M.D MARKET
        </Link>
        {user && (
          <div className="flex items-center gap-3 text-sm">
            <span className="rounded-full border border-cyan-400/40 bg-cyan-400/10 px-3 py-1 font-medium text-cyan-200 shadow-[0_0_12px_rgb(34_211_238/0.35)]">
              {ROLE_INFO[user.role].label}
            </span>
            <span>{user.name}</span>
            <button
              type="button"
              onClick={changeRole}
              className="rounded-lg border border-white/15 px-3 py-1 hover:bg-white/10"
            >
              역할 바꾸기
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
