// 운영자: AI 정형화 센터 (PLAN 작업 9)
// AI ① 모션 벡터 추출기 → AI ② 로봇 학습 데이터 변환기 → 운영자 판매 승인. 두 AI 모두 버튼 한 번으로 끝까지 실행된다

import Link from "next/link";
import { Suspense } from "react";
import RoleGate from "@/app/ui/role-gate";
import { isAdminRequest } from "@/lib/server/role";
import NotAdmin from "@/app/admin/ui/not-admin";
import { getFormatQueue } from "@/lib/server/motions";
import FormatCard from "./ui/format-card";
import SaleCard from "./ui/sale-card";

export default function FormatPage() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-8 px-6 py-10">
      <RoleGate role="admin">
        <section className="flex flex-col gap-2">
          <Link href="/admin" className="text-sm text-slate-600 hover:underline">
            ← 운영자 화면
          </Link>
          <p className="eyebrow">AI 정형화 센터</p>
          <h1 className="text-2xl font-bold text-neon sm:text-3xl">버튼 한 번으로 영상을 로봇 학습 데이터로</h1>
          <p className="text-sm text-slate-700">
            AI ①이 영상 속 사람의 관절 벡터를 뽑고, AI ②가 그 벡터를 로봇이 배울 수 있는 데이터로 바꿔요. 결과를 3D로
            확인하고 현장·가격을 넣어 승인해야 판매 목록에 올라가요.
          </p>
        </section>

        <Suspense fallback={<p className="text-slate-600">목록을 불러오는 중…</p>}>
          <Queue />
        </Suspense>
      </RoleGate>
    </main>
  );
}

async function Queue() {
  // 운영자로 로그인하지 않았으면 운영자 데이터(원본 영상 주소 등)를 내려보내지 않고 안내를 보여 준다
  if (!(await isAdminRequest())) return <NotAdmin />;
  const { approved, formatted } = await getFormatQueue();
  const waitingConvert = formatted.filter((m) => !m.converted).length;
  return (
    <>
      <section className="grid gap-4 md:grid-cols-2">
        <PlatformPanel
          tag="AI ①"
          accent="accent-cyan"
          title="모션 벡터 추출기"
          flow={["영상", "포즈 모델", "관절 33개 x·y·z", "정리·표준화"]}
          output="장면별 관절 벡터 (rmd-pose33-v1)"
          waiting={approved.length}
          waitingLabel="추출 대기"
        />
        <PlatformPanel
          tag="AI ②"
          accent="accent-violet"
          title="로봇 학습 데이터 변환기"
          flow={["관절 벡터", "움직임 데이터 8종", "학습 에피소드", "품질 검사·현장 분류"]}
          output="로봇 학습 데이터 (rmd-robot-dataset-v1)"
          waiting={waitingConvert}
          waitingLabel="변환 대기"
        />
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold">AI ① 벡터 추출 대기 ({approved.length})</h2>
        {approved.length === 0 ? (
          <Empty text="추출할 영상이 없어요. 검수 대기 영상에서 먼저 승인해 주세요." />
        ) : (
          approved.map((m) => <FormatCard key={m.id} motion={m} />)
        )}
      </section>
      <section className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold">AI ② 로봇 데이터 변환 · 판매 승인 대기 ({formatted.length})</h2>
        {formatted.length === 0 ? (
          <Empty text="변환하거나 판매 승인할 동작이 없어요." />
        ) : (
          formatted.map((m) => m.joints && <SaleCard key={m.id} motion={m} joints={m.joints} />)
        )}
      </section>
    </>
  );
}

// AI 플랫폼 소개판: 무엇을 받아 어떤 단계를 거쳐 무엇을 내놓는지, 지금 몇 개가 기다리는지
function PlatformPanel(props: {
  tag: string;
  accent: string;
  title: string;
  flow: string[];
  output: string;
  waiting: number;
  waitingLabel: string;
}) {
  return (
    <div className={`glass neon-top ${props.accent} flex flex-col gap-3 rounded-2xl p-5`}>
      <div className="flex items-center justify-between gap-3">
        <p className="flex items-center gap-2 font-semibold">
          <span className="rounded-md bg-white/70 px-2 py-0.5 text-xs">{props.tag}</span>
          {props.title}
        </p>
        <span className="flex items-center gap-2 text-xs text-slate-700">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-700 opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-700" />
          </span>
          원터치 · {props.waitingLabel} {props.waiting}
        </span>
      </div>
      <ol className="flex flex-wrap items-center gap-1 text-xs text-slate-800">
        {props.flow.map((f, i) => (
          <li key={f} className="flex items-center gap-1">
            {i > 0 && <span className="text-slate-500">→</span>}
            <span className="rounded-full border border-black/[0.07] bg-white/50 px-2 py-0.5">{f}</span>
          </li>
        ))}
      </ol>
      <p className="text-xs text-slate-600">결과: {props.output}</p>
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return <p className="rounded-xl border border-dashed border-black/10 p-6 text-slate-600">{text}</p>;
}
