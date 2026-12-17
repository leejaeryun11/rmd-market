// 구매한 동작의 관절 데이터 파일 내려받기 (판매 중인 동작만, 원본 영상 정보는 넣지 않는다)

import { getBuyerMotionDetail } from "@/lib/server/motions";
import { buildMotionDataset } from "@/lib/motion-dataset";

export async function GET(_req: Request, ctx: RouteContext<"/api/motions/[id]/download">) {
  const { id } = await ctx.params;
  const motion = await getBuyerMotionDetail(id);
  if (!motion) {
    return Response.json({ error: "찾는 동작이 없거나 판매가 끝났습니다." }, { status: 404 });
  }

  const file = {
    name: motion.name,
    description: motion.description,
    supportedRobots: motion.supportedRobots,
    ...motion.joints, // format, fps, frames(장면별 33개 관절 좌표), confidence(있을 때만)
    // 로봇 학습용 움직임 데이터: 몸 위치, 관절 회전, 손 모양, 몸 중심 이동, 동작 시간, 신뢰도, 이벤트 라벨
    dataset: buildMotionDataset(motion.joints),
  };
  const fileName = encodeURIComponent(`${motion.name}.json`);
  return new Response(JSON.stringify(file), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename*=UTF-8''${fileName}`,
    },
  });
}
