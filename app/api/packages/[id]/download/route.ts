// 묶음 패키지 내려받기: 담긴 동작(판매 중인 것만)의 관절 데이터·로봇 학습 데이터를 파일 하나로 (원본 영상 정보는 넣지 않는다)

import { getBuyerPackage } from "@/lib/server/catalog";
import { getBuyerMotionDetail } from "@/lib/server/motions";
import { isBuyerRequest } from "@/lib/server/role";
import { convertForRobot } from "@/lib/robot-training";
import { SITE_LABEL } from "@/lib/sites";

export async function GET(_req: Request, ctx: RouteContext<"/api/packages/[id]/download">) {
  if (!(await isBuyerRequest())) {
    return Response.json({ error: "구매자로 로그인해야 내려받을 수 있습니다." }, { status: 401 });
  }
  const { id } = await ctx.params;
  const pkg = await getBuyerPackage(id);
  if (!pkg) return Response.json({ error: "찾는 패키지가 없거나 판매가 끝났습니다." }, { status: 404 });

  const motions = (await Promise.all(pkg.motions.map((m) => getBuyerMotionDetail(m.id)))).flatMap((m) => {
    if (!m) return [];
    const robot = convertForRobot(m.joints);
    return [{
      name: m.name,
      description: m.description,
      site: m.site ? SITE_LABEL[m.site] : null,
      supportedRobots: m.supportedRobots,
      ...m.joints,
      dataset: robot.motion,
      episode: robot.episode,
      quality: robot.quality,
    }];
  });
  const file = { package: pkg.name, description: pkg.description, site: pkg.site ? SITE_LABEL[pkg.site] : null, count: motions.length, motions };
  const fileName = encodeURIComponent(`${pkg.name}.json`);
  return new Response(JSON.stringify(file), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename*=UTF-8''${fileName}`,
    },
  });
}
