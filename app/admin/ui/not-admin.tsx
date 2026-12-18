// 운영자로 로그인하지 않았을 때 운영자 데이터 대신 보여 주는 안내

import Link from "next/link";

export default function NotAdmin() {
  return (
    <div className="glass flex flex-col items-start gap-4 rounded-xl p-6">
      <p className="text-slate-700">운영자로 로그인해야 볼 수 있어요. 로그인이 끝났거나 만료되었을 수 있어요.</p>
      <Link href="/login" className="rounded-lg btn-neon px-4 py-2 text-sm font-medium text-white">
        로그인하러 가기
      </Link>
    </div>
  );
}
