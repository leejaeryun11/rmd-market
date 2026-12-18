"use client";

// 역할별 첫 화면의 공통 틀: 인사말, 왼쪽에 아이콘 메뉴 3개를 세로 한 줄로, 오른쪽에 자동화 처리 현황판

import Link from "next/link";
import type { ReactNode } from "react";
import { ROLE_INFO, type Role } from "@/lib/roles";
import { useCurrentUser } from "@/lib/current-user";
import RoleGate from "@/app/ui/role-gate";
import MenuIconSvg, { type MenuIcon } from "@/app/ui/menu-icons";

// 메뉴마다 돌려 가며 쓰는 색 (아이콘 테두리·글자색)
const ACCENTS = [
  { card: "accent-cyan", icon: "border-sky-500/30 bg-sky-500/10 text-sky-600 shadow-sm" },
  { card: "accent-violet", icon: "border-indigo-500/30 bg-indigo-500/10 text-indigo-600 shadow-sm" },
  { card: "accent-green", icon: "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 shadow-sm" },
  { card: "accent-pink", icon: "border-rose-500/30 bg-rose-500/10 text-rose-600 shadow-sm" },
  { card: "accent-blue", icon: "border-cyan-500/30 bg-cyan-500/10 text-cyan-600 shadow-sm" },
];

export type HomeMenu = { title: string; description: string; href: string; icon: MenuIcon };

export default function RoleHome({ role, menus, aside }: { role: Role; menus: HomeMenu[]; aside?: ReactNode }) {
  const { user } = useCurrentUser();

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-8 px-6 py-10">
      <RoleGate role={role}>
        <section className="flex flex-col gap-2">
          <p className="eyebrow">{ROLE_INFO[role].label} 화면</p>
          <h1 className="text-2xl font-bold text-neon sm:text-3xl">{user?.name}님, 안녕하세요</h1>
          <p className="text-slate-700">{ROLE_INFO[role].description}</p>
        </section>

        <div className="grid items-start gap-6 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <nav aria-label="메뉴" className="flex flex-col gap-3">
            {menus.map((menu, i) => {
              const accent = ACCENTS[i % ACCENTS.length];
              return (
                <Link
                  key={menu.href}
                  href={menu.href}
                  className={`group glass neon-hover ${accent.card} flex items-center gap-4 rounded-xl p-4`}
                >
                  <span className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border ${accent.icon}`}>
                    <MenuIconSvg name={menu.icon} className="h-7 w-7" />
                  </span>
                  <span className="flex flex-1 flex-col gap-0.5">
                    <span className="font-semibold">{menu.title}</span>
                    <span className="text-sm text-slate-600">{menu.description}</span>
                  </span>
                  <span aria-hidden className="text-slate-500 transition-transform group-hover:translate-x-1 group-hover:text-slate-800">
                    →
                  </span>
                </Link>
              );
            })}
          </nav>
          {aside}
        </div>
      </RoleGate>
    </main>
  );
}
