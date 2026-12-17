"use client";

// 역할별 첫 화면의 공통 틀: 인사말, 설명, 앞으로 생길 메뉴 목록

import Link from "next/link";
import { ROLE_INFO, type Role } from "@/lib/roles";
import { useCurrentUser } from "@/lib/current-user";
import RoleGate from "@/app/ui/role-gate";

export default function RoleHome({
  role,
  menus,
}: {
  role: Role;
  menus: { title: string; description: string; href?: string }[]; // href가 있으면 이동 가능한 메뉴
}) {
  const { user } = useCurrentUser();

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-8 px-6 py-10">
      <RoleGate role={role}>
        <section className="flex flex-col gap-2">
          <p className="text-sm font-semibold text-blue-600">{ROLE_INFO[role].label} 화면</p>
          <h1 className="text-2xl font-bold">{user?.name}님, 안녕하세요</h1>
          <p className="text-zinc-600 dark:text-zinc-400">{ROLE_INFO[role].description}</p>
        </section>

        <section className="grid gap-4 sm:grid-cols-2">
          {menus.map((menu) =>
            menu.href ? (
              <Link
                key={menu.title}
                href={menu.href}
                className="flex flex-col gap-1 rounded-xl border border-zinc-200 p-5 hover:border-blue-500 hover:bg-blue-50 dark:border-zinc-800 dark:hover:bg-zinc-900"
              >
                <span className="font-semibold">{menu.title} →</span>
                <span className="text-sm text-zinc-600 dark:text-zinc-400">{menu.description}</span>
              </Link>
            ) : (
              <div
                key={menu.title}
                className="flex flex-col gap-1 rounded-xl border border-dashed border-zinc-300 p-5 dark:border-zinc-700"
              >
                <span className="font-semibold">{menu.title}</span>
                <span className="text-sm text-zinc-600 dark:text-zinc-400">{menu.description}</span>
                <span className="mt-2 text-xs text-zinc-400">준비 중</span>
              </div>
            ),
          )}
        </section>
      </RoleGate>
    </main>
  );
}
