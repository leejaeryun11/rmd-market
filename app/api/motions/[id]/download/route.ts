// 구매한 동작의 관절 데이터 파일 내려받기 (판매 중인 동작만, 원본 영상 정보는 넣지 않는다)

import { getBuyerMotionDetail } from "@/lib/server/motions";
import { isBuyerRequest } from "@/lib/server/role";
import { convertForRobot } from "@/lib/robot-training";
import { SITE_LABEL } from "@/lib/sites";
import { EXT_FORMAT, EXT_NAMES, extendFrame } from "@/lib/skeleton-ext";
import { JOINT_NAMES } from "@/lib/joints";

export async function GET(_req: Request, ctx: RouteContext<"/api/motions/[id]/download">) {
  // 구매자(고객사)로 로그인한 사람만 데이터 파일을 받을 수 있다
  if (!(await isBuyerRequest())) {
    return Response.json({ error: "구매자로 로그인해야 내려받을 수 있습니다." }, { status: 401 });
  }
  const { id } = await ctx.params;
  const motion = await getBuyerMotionDetail(id);
  if (!motion) {
    return Response.json({ error: "찾는 동작이 없거나 판매가 끝났습니다." }, { status: 404 });
  }

  const robot = convertForRobot(motion.joints);
  const file = {
    name: motion.name,
    site: motion.site ? SITE_LABEL[motion.site] : null,
    description: motion.description,
    supportedRobots: motion.supportedRobots,
    ...motion.joints, // format, fps, frames(장면별 33개 관절 좌표), confidence(있을 때만)
    // 로봇 학습용 움직임 데이터: 몸 위치, 관절 회전, 손 모양, 몸 중심 이동, 동작 시간, 신뢰도, 이벤트 라벨
    dataset: robot.motion,
    // 로봇 모방 학습용 에피소드: 장면마다 지금 자세(observation)와 다음 목표 자세(action), 정규화 통계
    episode: robot.episode,
    quality: robot.quality,
    // 확장 뼈대 80개 관절: 33개 관절에서 척추·쇄골·손가락을 계산한 추정 관절 (카메라로 잰 값이 아님)
    extendedSkeleton: {
      format: EXT_FORMAT,
      derived: true,
      names: [...JOINT_NAMES, ...EXT_NAMES],
      frames: motion.joints.frames.map((f) => extendFrame(f)),
    },
  };
  const fileName = encodeURIComponent(`${motion.name}.json`);
  return new Response(JSON.stringify(file), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename*=UTF-8''${fileName}`,
    },
  });
}
