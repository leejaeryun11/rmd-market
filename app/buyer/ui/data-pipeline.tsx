// 구매자 상세 화면 아래쪽: 이 동작 데이터가 로봇 학습용 데이터로 바뀌는 5단계와, 실제로 들어 있는 8가지 데이터 구성
// 숫자는 모두 이 상품의 관절 데이터에서 계산한 값이다 (lib/motion-dataset.ts). 원본 영상은 보여 주지 않는다.

import type { JointData } from "@/lib/joints";
import { buildMotionDataset, summarizeDataset } from "@/lib/motion-dataset";

export default function DataPipeline({
  joints,
  supportedRobots,
}: {
  joints: JointData;
  supportedRobots: string[];
}) {
  const dataset = buildMotionDataset(joints);
  const items = summarizeDataset(joints, dataset);
  const n = joints.frames.length;
  const duration = (n / joints.fps).toFixed(2);
  const eventText =
    dataset.events.length > 0
      ? `발 디딤 이벤트 ${dataset.events.length}개 (${dataset.events
          .slice(0, 3)
          .map((e) => `${e.time.toFixed(2)}초 ${e.label}`)
          .join(", ")}${dataset.events.length > 3 ? " …" : ""})`
      : "발 디딤 이벤트 없음 (발이 바닥에서 떨어지지 않는 동작)";

  const steps = [
    {
      title: "원본 영상 수집",
      body: "행동 영상에서 프레임, 시간 정보, 촬영 환경 정보를 확보합니다.",
      here: `${duration}초 분량 · 초당 ${joints.fps}장면. 원본 영상은 운영자만 보관하고 구매자에게는 제공하지 않아요.`,
    },
    {
      title: "인체 포즈 추정",
      body: "AI가 프레임별 인체 키포인트와 자세를 추정하여 시간에 따른 움직임 데이터로 구성합니다.",
      here: `MediaPipe로 장면마다 관절 33개를 추정해 ${n}장면의 3차원 좌표(미터)로 만들었어요.`,
    },
    {
      title: "행동 분할 및 데이터 정제",
      body: "동작 구간을 분리하고 좌우 움직임, 관절 궤적, 이벤트 라벨과 품질 정보를 구성합니다.",
      here: `떨림 보정(앞뒤 장면 평균)과 바닥 높이 맞춤을 했어요. ${eventText}.`,
    },
    {
      title: "로봇별 리타게팅",
      body: "사람의 움직임을 대상 로봇의 신체 구조, 관절 범위, 좌표계에 맞춰 변환합니다.",
      here: `대상 로봇: ${supportedRobots.join(", ") || "미정"}. 좌표계는 x 왼쪽·y 위·z 앞, 단위 미터로 통일해 제공해요.`,
    },
    {
      title: "로봇 학습용 데이터셋",
      body: "검증된 데이터를 학습 파이프라인에 전달할 수 있는 구조화된 패키지로 제공합니다.",
      here: `구매하면 관절 좌표와 아래 데이터 구성(${items.filter((i) => i.included).length}가지)이 담긴 JSON 파일 하나를 내려받아요.`,
    },
  ];

  return (
    <div className="flex flex-col gap-10">
      <section className="flex flex-col gap-4 border-t border-black/[0.07] pt-8">
        <div className="flex flex-col gap-1">
          <p className="eyebrow">data pipeline</p>
          <h2 className="text-xl font-bold sm:text-2xl">이 데이터가 로봇 학습에 사용되는 과정</h2>
          <p className="text-sm text-slate-600">
            사람의 행동 영상에서 AI 분석용 데이터와 로봇별 변환 데이터를 만드는 과정
          </p>
        </div>
        <ol className="flex flex-col gap-2">
          {steps.map((step, i) => (
            <li key={step.title}>
              <details className="group glass rounded-xl">
                <summary className="flex cursor-pointer list-none items-center gap-4 p-4 [&::-webkit-details-marker]:hidden">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-cyan-600/10 text-lg font-bold text-cyan-700">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <span className="flex flex-1 flex-col gap-0.5">
                    <span className="text-xs font-semibold tracking-widest text-cyan-700/80">
                      STEP {String(i + 1).padStart(2, "0")}
                    </span>
                    <span className="font-semibold">{step.title}</span>
                    <span className="text-sm text-slate-600">{step.body}</span>
                  </span>
                  <span aria-hidden className="text-xl text-cyan-700 transition-transform group-open:rotate-90">
                    ›
                  </span>
                </summary>
                <p className="mx-4 mb-4 rounded-lg bg-white/50 px-4 py-3 text-sm text-slate-800">
                  <span className="mr-2 font-semibold text-cyan-700">이 상품에서는</span>
                  {step.here}
                </p>
              </details>
            </li>
          ))}
        </ol>
      </section>

      <section className="flex flex-col gap-4 border-t border-black/[0.07] pt-8">
        <div className="flex flex-col gap-1">
          <p className="eyebrow">dataset</p>
          <h2 className="text-xl font-bold sm:text-2xl">제공 데이터 구성</h2>
          <p className="text-sm text-slate-600">신체의 움직임을 아래 8가지 데이터로 바꿔 담았어요.</p>
        </div>
        <ul className="grid gap-3 sm:grid-cols-2">
          {items.map((item) => (
            <li
              key={item.key}
              className={`glass flex flex-col gap-2 rounded-xl p-4 ${item.included ? "" : "opacity-60"}`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2">
                  <span
                    aria-hidden
                    className={`flex h-5 w-5 items-center justify-center rounded-full border text-xs ${
                      item.included ? "border-cyan-700 text-cyan-700" : "border-slate-500 text-slate-500"
                    }`}
                  >
                    {item.included ? "✓" : "–"}
                  </span>
                  <span className="font-semibold">{item.title}</span>
                  <span className="text-xs text-slate-600">{item.key}</span>
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs ${
                    item.included ? "bg-cyan-600/10 text-cyan-800" : "bg-white/50 text-slate-600"
                  }`}
                >
                  {item.included ? "포함" : "미포함"}
                </span>
              </div>
              <p className="text-sm text-slate-700">{item.meaning}</p>
              <p className="text-sm text-cyan-900/90">{item.detail}</p>
            </li>
          ))}
        </ul>
        <p className="text-xs text-slate-500">
          ※ 실제 제공 데이터와 로봇별 변환 지원 여부는 상품별 명세를 기준으로 표시합니다.
        </p>
      </section>
    </div>
  );
}
