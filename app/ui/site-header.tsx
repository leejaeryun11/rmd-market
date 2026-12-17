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
    <header className="border-b border-zinc-200 dark:border-zinc-800">
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-6 py-4">
        <Link href={user ? ROLE_INFO[user.role].path : "/"} className="text-lg font-bold">
          R.M.D Market
        </Link>
        {user && (
          <div className="flex items-center gap-3 text-sm">
            <span className="rounded-full bg-blue-50 px-3 py-1 font-medium text-blue-700 dark:bg-blue-950 dark:text-blue-300">
              {ROLE_INFO[user.role].label}
            </span>
            <span>{user.name}</span>
            <button
              type="button"
              onClick={changeRole}
              className="rounded-lg border border-zinc-300 px-3 py-1 hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
            >
              역할 바꾸기
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
