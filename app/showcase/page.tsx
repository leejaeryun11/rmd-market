// 회사 소개(홍보) 대시보드: 누구나 로그인 없이 R.M.D Market이 무엇을 하는지, 지금 얼마나 많은 데이터가 있는지 본다
// 숫자는 판매 중인 데이터에서 바로 세고, 판매 금액·수익·제공자 이름 같은 운영자 전용 정보는 보여 주지 않는다
// 3D 시연은 데이터베이스가 아니라 코드 안의 샘플 동작 앞부분만 잘라 쓴다 (판매 데이터 전체를 공개하지 않기 위해)

import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { getPublicStats } from "@/lib/server/catalog";
import { buildSampleMotions } from "@/lib/sample-motions";
import { sceneKeyFor } from "@/lib/scenes";
import { EXT_JOINT_COUNT } from "@/lib/skeleton-ext";
import { JOINT_NAMES } from "@/lib/joints";
import { STATE_NAMES } from "@/lib/robot-training";
import { SITE_DESCRIPTION, SITE_LABEL, SITES } from "@/lib/sites";
import SkeletonViewer from "@/app/ui/skeleton-viewer";
import SiteBars from "./ui/site-bars";

export const metadata: Metadata = {
  title: "R.M.D Market 소개 · 로봇이 배울 사람의 동작 데이터",
  description: "사람의 동작 영상을 로봇 학습용 표준 데이터로 바꿔 로봇 회사에 공급하는 모션 데이터 장터",
};

// 3D 시연용: 설거지하기 샘플 앞 4초만
function demoMotion() {
  const all = buildSampleMotions();
  const m = all.find((s) => s.name === "설거지하기") ?? all[0];
  const frames = m.joints.frames.slice(0, m.joints.fps * 4);
  return { name: m.name, description: m.description, site: m.site, joints: { ...m.joints, frames } };
}

const STEPS = [
  { n: "01", title: "누구나 촬영·업로드", body: "촬영 기준에 맞춘 동작 영상을 올리면 AI가 길이·전신·확신도를 자동 검사해요." },
  { n: "02", title: "운영자 검수", body: "검사를 통과한 영상을 사람이 한 번 더 보고 승인하거나 반려해요." },
  { n: "03", title: "AI ① 모션 벡터 추출", body: "버튼 하나로 영상 속 사람의 관절 좌표를 장면마다 뽑아 표준 형식으로 정리해요." },
  { n: "04", title: "AI ② 로봇 학습 데이터 변환", body: "관절 움직임을 로봇 학습 에피소드로 바꾸고 품질 검사·현장 분류까지 끝내요." },
  { n: "05", title: "승인 후 판매", body: "운영자가 3D로 확인하고 승인한 데이터만 판매 목록에 올라가요." },
];

const PROMISES = [
  { title: "원본 영상은 비공개", body: "구매자에게는 가상 형상이 같은 동작을 하는 모습만 보여 주고, 원본은 운영자만 봐요." },
  { title: "30일 뒤 자동 삭제", body: "원본 영상은 올린 지 30일이 지나면 자동으로 지워요. 운영자가 고른 영상만 예외예요." },
  { title: "사람이 승인한 데이터만", body: "AI가 만든 결과도 운영자가 승인하기 전에는 판매하지 않아요." },
];

export default function ShowcasePage() {
  const demo = demoMotion();
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-16 px-6 py-14">
      {/* 첫 화면: 회사 한 줄 소개 */}
      <section className="grid items-center gap-10 lg:grid-cols-[1.1fr_1fr]">
        <div className="flex flex-col gap-5">
          <p className="eyebrow">R.M.D Market · Robot Motion Data</p>
          <h1 className="text-neon text-4xl font-bold leading-tight sm:text-5xl">
            로봇이 배울 사람의 동작,
            <br />
            데이터로 만들어 드립니다
          </h1>
          <p className="max-w-xl text-lg text-slate-700">
            누구나 찍은 동작 영상을 AI가 로봇 학습용 표준 데이터로 바꿉니다. 로봇 회사는 직접 촬영하지 않고 필요한 현장의
            동작을 사서 바로 학습에 쓰고, 영상을 올린 분은 판매 수익의 70%를 받습니다.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link href="/" className="btn-neon rounded-xl px-5 py-3 font-medium">
              지금 시작하기
            </Link>
            <Link href="/login" className="rounded-xl border border-black/10 bg-white/70 px-5 py-3 font-medium hover:bg-white">
              고객사 로그인
            </Link>
          </div>
        </div>
        <div className="glass rounded-3xl p-3">
          <SkeletonViewer joints={demo.joints} sceneKey={sceneKeyFor(demo.name, demo.description, demo.site)} />
          <p className="px-2 pt-3 text-sm text-slate-600">
            실제 판매 데이터 예시 · <b className="text-slate-800">{demo.name}</b> — 가상 형상이 접시를 들고 닦는 동작이에요.
          </p>
        </div>
      </section>

      {/* 지금 숫자 */}
      <Suspense fallback={<p className="text-slate-600">숫자를 불러오는 중…</p>}>
        <LiveNumbers />
      </Suspense>

      {/* 만드는 과정 */}
      <section className="flex flex-col gap-5">
        <Heading eyebrow="How it works" title="영상 한 편이 로봇 학습 데이터가 되기까지" />
        <ol className="grid gap-3 md:grid-cols-5">
          {STEPS.map((s) => (
            <li key={s.n} className="glass flex flex-col gap-2 rounded-2xl p-5">
              <span className="text-sm font-semibold text-[#0a84ff]">{s.n}</span>
              <span className="font-semibold">{s.title}</span>
              <span className="text-sm text-slate-600">{s.body}</span>
            </li>
          ))}
        </ol>
      </section>

      {/* 데이터 사양 */}
      <section className="flex flex-col gap-5">
        <Heading eyebrow="Data spec" title="받는 데이터는 이렇게 생겼어요" />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Spec value={`${EXT_JOINT_COUNT}개`} label="관절" note={`영상에서 잰 ${JOINT_NAMES.length}개 + 척추·쇄골·손가락 ${EXT_JOINT_COUNT - JOINT_NAMES.length}개 계산`} />
          <Spec value="초당 30장면" label="시간 해상도" note="미터 단위 3D 좌표, 바닥 기준 높이" />
          <Spec value={`${STATE_NAMES.length}개 값`} label="로봇 학습 상태" note="관절 각도·몸 중심·방향·손 위치를 관찰·행동 쌍으로" />
          <Spec value="5가지" label="자동 품질 검사" note="길이·값 이상·몸 크기·관절 튐·추정 신뢰도" />
        </div>
      </section>

      {/* 약속 */}
      <section className="flex flex-col gap-5">
        <Heading eyebrow="Trust" title="사람과 데이터를 지키는 약속" />
        <div className="grid gap-3 md:grid-cols-3">
          {PROMISES.map((p) => (
            <div key={p.title} className="glass flex flex-col gap-2 rounded-2xl p-5">
              <span className="font-semibold">✓ {p.title}</span>
              <span className="text-sm text-slate-600">{p.body}</span>
            </div>
          ))}
        </div>
      </section>

      {/* 마무리 */}
      <section className="glass neon-top accent-violet flex flex-col items-center gap-4 rounded-3xl px-6 py-12 text-center">
        <h2 className="text-neon text-2xl font-bold sm:text-3xl">우리 로봇에 필요한 동작, 오늘 바로 찾아보세요</h2>
        <p className="max-w-xl text-slate-700">동작 영상을 가진 분은 올려서 수익을 나누고, 로봇 회사는 필요한 현장의 데이터를 바로 받아 학습에 씁니다.</p>
        <div className="flex flex-wrap justify-center gap-3">
          <Link href="/" className="btn-neon rounded-xl px-5 py-3 font-medium">
            영상 올리고 수익 받기
          </Link>
          <Link href="/login" className="rounded-xl border border-black/10 bg-white/70 px-5 py-3 font-medium hover:bg-white">
            동작 데이터 구매하기
          </Link>
        </div>
      </section>
    </main>
  );
}

async function LiveNumbers() {
  // 요청마다 새로 세도록 먼저 알린다 (이 신호는 아래 오류 처리에 잡히면 안 된다)
  await connection();
  const s = await getPublicStats().catch((e: unknown) => {
    console.error("공개 통계를 읽지 못했습니다:", e instanceof Error ? e.message : e);
    return null;
  });
  if (!s) return <p className="text-slate-600">지금은 숫자를 불러오지 못했어요. 잠시 후 다시 봐 주세요.</p>;
  const rows = SITES.map((site) => ({ label: SITE_LABEL[site], value: s.bySite[site], note: SITE_DESCRIPTION[site] }));
  return (
    <>
      <section className="flex flex-col gap-5">
        <Heading eyebrow="Live dashboard" title="지금 R.M.D Market에는" note="판매 중인 데이터에서 실시간으로 세어요" />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Stat value={s.motions} unit="개" label="판매 중인 동작 데이터" />
          <Stat value={SITES.length} unit="곳" label="현장 분류 (가정·공장·병원·공통)" />
          <Stat value={s.robots.length} unit="종" label="지원 로봇 종류" />
          <Stat value={s.providers} unit="명" label="참여한 영상 제공자" />
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
        <div className="glass flex flex-col gap-4 rounded-2xl p-6">
          <h3 className="font-semibold">현장별 동작 데이터</h3>
          <SiteBars rows={rows} />
        </div>
        <div className="glass flex flex-col gap-4 rounded-2xl p-6">
          <h3 className="font-semibold">많이 지원하는 로봇</h3>
          <ul className="flex flex-wrap gap-2">
            {s.robots.slice(0, 10).map((r) => (
              <li key={r.name} className="rounded-full border border-black/[0.07] bg-white/70 px-3 py-1 text-sm text-slate-700">
                {r.name} <span className="tabular-nums text-slate-500">{r.count}</span>
              </li>
            ))}
          </ul>
          <div className="mt-auto grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-white/70 p-4">
              <p className="text-3xl font-bold tabular-nums">70%</p>
              <p className="text-sm text-slate-600">영상 제공자 몫</p>
            </div>
            <div className="rounded-xl bg-white/70 p-4">
              <p className="text-3xl font-bold tabular-nums">30%</p>
              <p className="text-sm text-slate-600">R.M.D 운영 몫</p>
            </div>
          </div>
        </div>
      </section>

      {s.packages.length > 0 && (
        <section className="flex flex-col gap-5">
          <Heading eyebrow="Packages" title="현장별 묶음 패키지" note="필요한 현장 동작을 한 번에, 따로 살 때보다 싸게" />
          <div className="grid gap-3 md:grid-cols-3">
            {s.packages.map((p) => (
              <div key={p.id} className="glass flex flex-col gap-1 rounded-2xl p-5">
                <span className="text-xs text-slate-500">{p.site ? SITE_LABEL[p.site] : "여러 현장"}</span>
                <span className="text-lg font-semibold">{p.name}</span>
                <span className="text-sm text-slate-600">
                  동작 {p.count}개{p.discount > 0 && <> · <b className="text-rose-600">{p.discount}% 할인</b></>}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </>
  );
}

function Heading({ eyebrow, title, note }: { eyebrow: string; title: string; note?: string }) {
  return (
    <div className="flex flex-col gap-1">
      <p className="eyebrow">{eyebrow}</p>
      <h2 className="text-2xl font-bold">{title}</h2>
      {note && <p className="text-sm text-slate-600">{note}</p>}
    </div>
  );
}

function Stat({ value, unit, label }: { value: number; unit: string; label: string }) {
  return (
    <div className="glass flex flex-col gap-1 rounded-2xl p-5">
      <p className="text-4xl font-bold tabular-nums text-slate-900">
        {value}
        <span className="ml-1 text-lg font-semibold text-slate-500">{unit}</span>
      </p>
      <p className="text-sm text-slate-600">{label}</p>
    </div>
  );
}

function Spec({ value, label, note }: { value: string; label: string; note: string }) {
  return (
    <div className="glass flex flex-col gap-1 rounded-2xl p-5">
      <p className="text-xs text-slate-500">{label}</p>
      <p className="text-2xl font-bold">{value}</p>
      <p className="text-sm text-slate-600">{note}</p>
    </div>
  );
}
