"use client";

// 모든 화면 맨 위의 머리글: 서비스 이름, 회사 소개 링크, 지금 고른 역할과 이름, 역할 바꾸기 버튼

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ROLE_INFO } from "@/lib/roles";
import { clearUser, useCurrentUser } from "@/lib/current-user";
import { logout } from "@/app/login/actions";

export default function SiteHeader() {
  const router = useRouter();
  const { user } = useCurrentUser();

  // 로그아웃: 서버의 로그인 표 쿠키와 화면에 저장한 역할을 함께 지운다
  async function signOut() {
    await logout();
    clearUser();
    router.push("/");
  }

  return (
    <header className="sticky top-0 z-20 border-b border-black/[0.07] bg-slate-50/40 backdrop-blur-xl">
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-6 py-4">
        <Link href={user ? ROLE_INFO[user.role].path : "/"} className="text-lg font-bold tracking-[0.15em] text-neon">
          R.M.D MARKET
        </Link>
        <Link href="/showcase" className="mr-auto text-sm text-slate-600 hover:text-slate-900">
          회사 소개
        </Link>
        {user && (
          <div className="flex items-center gap-3 text-sm">
            <span className="rounded-full border border-cyan-600/40 bg-cyan-600/10 px-3 py-1 font-medium text-cyan-800">
              {ROLE_INFO[user.role].label}
            </span>
            <span>{user.name}님</span>
            <button
              type="button"
              onClick={signOut}
              className="rounded-lg border border-black/10 px-3 py-1 hover:bg-white/70"
            >
              {user.role === "provider" ? "나가기" : "로그아웃"}
            </button>
          </div>
        )}
        {!user && (
          <Link
            href="/login"
            className="rounded-lg border border-cyan-600/40 px-3 py-1 text-sm text-cyan-800 hover:bg-cyan-600/10"
          >
            로그인
          </Link>
        )}
      </div>
    </header>
  );
}
