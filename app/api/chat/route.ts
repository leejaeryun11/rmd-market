// AI 도우미(챗봇) 질문을 받아 답을 돌려준다. OpenAI 호출은 서버에서만 한다.

import { chat, cleanMessages } from "@/lib/server/chat";

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { messages?: unknown } | null;
  const messages = cleanMessages(body?.messages);
  if (!messages) {
    return Response.json({ ok: false, message: "질문은 500자 이내로 적어 주세요." }, { status: 400 });
  }
  const result = await chat(messages);
  return Response.json(result, { status: result.ok ? 200 : 503 });
}
