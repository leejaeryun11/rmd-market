// 영상 제공자: 영상 올리기 화면 (PLAN 작업 7, PRD must 1)

import Link from "next/link";
import RoleGate from "@/app/ui/role-gate";
import UploadForm from "./ui/upload-form";

export default function UploadPage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-8 px-6 py-10">
      <RoleGate role="provider">
        <section className="flex flex-col gap-2">
          <Link href="/provider" className="text-sm text-zinc-500 hover:underline">
            ← 영상 제공자 화면
          </Link>
          <p className="text-sm font-semibold text-blue-600">영상 올리기</p>
          <h1 className="text-2xl font-bold">동작 영상을 올려 주세요</h1>
        </section>

        <section className="flex flex-col gap-3 rounded-xl border border-zinc-200 p-5 dark:border-zinc-800">
          <h2 className="font-semibold">촬영 기준</h2>
          <ul className="list-disc space-y-1 pl-5 text-sm text-zinc-700 dark:text-zinc-300">
            <li>100MB 이하의 mp4 또는 mov 파일만 올릴 수 있어요.</li>
            <li>영상 길이는 5초 이상 60초 이하여야 해요.</li>
            <li>동작하는 사람의 머리부터 발끝까지 전신이 영상 시간의 90% 이상 보여야 해요.</li>
            <li>여러 명이 나와도 괜찮아요. 가장 크게 움직이는 사람을 동작하는 사람으로 봐요.</li>
            <li>밝은 곳에서 몸이 가려지지 않게 찍어 주세요. 관절 인식 확신도가 80% 미만이면 통과하지 못해요.</li>
          </ul>
          <p className="text-xs text-zinc-500">
            검사는 내 브라우저 안에서 해요. 검사를 통과한 영상만 비공개 보관함에 올라가고, 운영자만 볼 수 있어요.
            원본 영상은 30일 뒤 자동으로 지워져요.
          </p>
        </section>

        <p className="rounded-xl bg-amber-50 p-4 text-sm font-medium text-amber-900 dark:bg-amber-950 dark:text-amber-200">
          본인 또는 촬영에 동의한 사람만 찍은 영상을 올려 주세요.
        </p>

        <UploadForm />
      </RoleGate>
    </main>
  );
}
