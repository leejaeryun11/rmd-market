"use client";

// 역할별 첫 화면의 공통 틀: 인사말, 설명, 앞으로 생길 메뉴 목록

import Link from "next/link";
import { ROLE_INFO, type Role } from "@/lib/roles";
import { useCurrentUser } from "@/lib/current-user";
import RoleGate from "@/app/ui/role-gate";

// 메뉴 카드마다 돌려 가며 쓰는 네온 색
const ACCENTS = ["accent-cyan", "accent-violet", "accent-green", "accent-pink"];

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
          <p className="eyebrow">{ROLE_INFO[role].label} 화면</p>
          <h1 className="text-2xl font-bold text-neon sm:text-3xl">{user?.name}님, 안녕하세요</h1>
          <p className="text-slate-300">{ROLE_INFO[role].description}</p>
        </section>

        <section className="grid gap-4 sm:grid-cols-2">
          {menus.map((menu, i) =>
            menu.href ? (
              <Link
                key={menu.title}
                href={menu.href}
                className={`glass neon-top neon-hover ${ACCENTS[i % ACCENTS.length]} flex flex-col gap-1 rounded-xl p-5`}
              >
                <span className="eyebrow">{String(i + 1).padStart(2, "0")}</span>
                <span className="font-semibold">{menu.title} →</span>
                <span className="text-sm text-slate-300">{menu.description}</span>
              </Link>
            ) : (
              <div
                key={menu.title}
                className="flex flex-col gap-1 rounded-xl border border-dashed border-white/15 p-5"
              >
                <span className="font-semibold">{menu.title}</span>
                <span className="text-sm text-slate-300">{menu.description}</span>
                <span className="mt-2 text-xs text-slate-400">준비 중</span>
              </div>
            ),
          )}
        </section>
      </RoleGate>
    </main>
  );
}
