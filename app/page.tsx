// 첫 화면: 서비스 소개와 역할 선택

import Link from "next/link";
import RoleSelect from "@/app/ui/role-select";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-10 px-6 py-16">
      <section className="flex flex-col gap-4">
        <p className="eyebrow">
          Robot Motion Data Market
        </p>
        <h1 className="text-neon text-3xl font-bold leading-tight sm:text-5xl">
          로봇에게 가르칠 동작,
          <br />
          이제 직접 촬영하지 말고 사서 쓰세요
        </h1>
        <p className="max-w-2xl text-slate-700">
          누구나 촬영 기준에 맞춰 동작 영상을 올리면 R.M.D Market이 로봇 학습용
          표준 데이터로 정형화합니다. 로봇 회사는 필요한 동작 데이터를 사서 바로
          학습에 쓰고, 판매 수익은 영상을 올린 분과 나눕니다.
        </p>
        <Link href="/showcase" className="w-fit text-sm font-medium text-[#0a84ff] hover:underline">
          R.M.D Market 한눈에 보기 →
        </Link>
      </section>

      <section className="glass neon-top accent-violet flex flex-col gap-4 rounded-2xl p-6">
        <h2 className="text-xl font-semibold">어떤 역할로 시작할까요?</h2>
        <RoleSelect />
      </section>
    </main>
  );
}
