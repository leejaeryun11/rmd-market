// 로그인 화면: 운영자와 구매자(고객사)는 아이디·비밀번호로 들어온다. 영상 제공자는 첫 화면에서 이름만 넣으면 된다.

import Link from "next/link";
import LoginForm from "./ui/login-form";

export default function LoginPage() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-6 px-6 py-16">
      <section className="flex flex-col gap-2 text-center">
        <p className="eyebrow">sign in</p>
        <h1 className="text-3xl font-bold text-neon">로그인</h1>
        <p className="text-sm text-slate-300">운영자와 구매자(고객사)는 받은 아이디로 로그인해 주세요.</p>
      </section>
      <LoginForm />
      <p className="text-center text-sm text-slate-400">
        영상을 올리는 일반 사용자는 로그인 없이{" "}
        <Link href="/" className="text-cyan-300 hover:underline">
          첫 화면
        </Link>
        에서 이름만 넣고 시작해요.
      </p>
    </main>
  );
}
