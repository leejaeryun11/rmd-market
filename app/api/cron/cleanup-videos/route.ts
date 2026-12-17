// 하루 한 번 Vercel 예약 실행(Cron)이 부르는 API: 올린 지 30일이 지난 원본 영상을 지운다 (PLAN 작업 11)
// 아무나 부르지 못하게, Vercel이 보내는 비밀 값(CRON_SECRET)이 맞을 때만 실행한다.

import { deleteExpiredVideos } from "@/lib/server/cleanup";

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    console.error("CRON_SECRET 환경 변수가 없어 영상 정리를 실행하지 않았습니다.");
    return Response.json({ error: "서버 설정이 끝나지 않았습니다." }, { status: 500 });
  }
  if (request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "권한이 없습니다." }, { status: 401 });
  }

  try {
    const result = await deleteExpiredVideos();
    console.log(`30일 지난 원본 영상 ${result.deleted}개를 지웠습니다.`);
    return Response.json(result);
  } catch (e) {
    console.error(e);
    return Response.json({ error: "영상 정리에 실패했습니다." }, { status: 500 });
  }
}
