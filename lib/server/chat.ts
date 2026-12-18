// 화면 구석 AI 도우미(챗봇): 서비스 사용법과 판매 중인 동작 데이터를 안내한다.
// API 키는 서버에서만 쓴다 (CLAUDE.md 규칙). 원본 영상, 영상 제공자 이름, 운영자 데이터는 AI에 보내지 않는다.

import "server-only";
import OpenAI from "openai";
import { getBuyerMotions } from "./motions";
import { overLimit, tooMany } from "./rate-limit";
import { formatWon } from "@/lib/format";
import { SITE_LABEL } from "@/lib/sites";

const MODEL = "gpt-5.4-mini";
const TIMEOUT_MS = 20_000;
// 요금 폭증을 막는 장치: 한 접속 주소는 1분에 8번, 서버 전체는 1시간에 300번까지
const PER_IP_LIMIT = 8;
const GLOBAL_LIMIT = 300;
// 보낼 수 있는 대화 크기
export const CHAT_MAX_MESSAGES = 10;
export const CHAT_MAX_CHARS = 500;

export type ChatMessage = { role: "user" | "assistant"; content: string };
export type ChatOutcome = { ok: true; reply: string } | { ok: false; message: string };

const SYSTEM_PROMPT = `당신은 R.M.D Market(로봇 모션 데이터 장터)의 AI 도우미 "R.m"입니다. 이름을 물으면 R.m이라고 답합니다. 한국어로, 3~5문장 안으로 짧고 친절하게 답합니다.

서비스 사실 (이 내용과 아래 판매 목록만 근거로 답하고, 모르는 것은 지어내지 말고 "운영자에게 문의해 주세요"라고 안내):
- 일반인(영상 제공자)이 촬영 기준에 맞춰 동작 영상을 올리면, AI가 검사하고 운영자가 승인한 뒤 AI(MediaPipe)가 관절 33개 좌표 데이터로 정형화해 판매합니다.
- 영상 제공자는 로그인 없이 첫 화면에서 이름만 넣고 시작합니다. 구매자(로봇 회사)와 운영자는 받은 아이디로 로그인합니다. 아이디·비밀번호는 알려 주지 않습니다.
- 촬영 기준: mp4·mov 파일, 50MB 이하(현재 저장소 한도), 길이 5~60초, 동작하는 사람의 머리부터 발끝까지 전신이 재생 시간의 90% 이상 보여야 합니다. 여러 명이 나오면 가장 크게 움직이는 사람을 기준으로 봅니다.
- 판매 금액은 영상 제공자 70%, R.M.D Market 30%로 나눕니다. 가격은 운영자가 정합니다.
- 구매자는 원본 영상을 볼 수 없고, 3D 가상 형상 미리보기만 봅니다. 구매하면 관절 좌표와 몸 위치·관절 회전·손 모양·중심 이동·시간·신뢰도 데이터가 담긴 JSON 파일을 내려받습니다.
- 실습용 서비스라 실제 결제·정산은 되지 않습니다. 로봇 연결·학습 기능은 없습니다.
- 동작 데이터는 쓰이는 현장별로 가정·공장·병원·공통 동작으로 나뉘어 있고, 구매자 목록 위 탭으로 골라 볼 수 있습니다.
- 운영자 AI 정형화 센터: AI ① 모션 벡터 추출기가 버튼 한 번으로 영상에서 관절 33개 벡터를 뽑고, AI ② 로봇 학습 데이터 변환기가 버튼 한 번으로 움직임 데이터·학습 에피소드(관찰값·행동값)·품질 검사·현장 분류를 만듭니다.
- 메뉴: 영상 제공자(영상 올리기, 내 영상, 수익 내역), 구매자(현장별 동작 목록·검색·상세·구매), 운영자(검수, AI 정형화 센터, 판매 현황).
- 동작을 추천할 때는 판매 목록에 있는 이름만 씁니다.`;

let client: OpenAI | null = null;
function getClient(): OpenAI {
  client ??= new OpenAI({ timeout: TIMEOUT_MS, maxRetries: 1 });
  return client;
}

// 받은 대화가 올바른 모양인지 확인하고, 최근 대화만 남긴다
export function cleanMessages(value: unknown): ChatMessage[] | null {
  if (!Array.isArray(value) || value.length === 0) return null;
  const list = value.slice(-CHAT_MAX_MESSAGES);
  const out: ChatMessage[] = [];
  for (const m of list) {
    if (!m || typeof m !== "object") return null;
    const { role, content } = m as Record<string, unknown>;
    if ((role !== "user" && role !== "assistant") || typeof content !== "string") return null;
    const text = content.trim();
    if (text === "" || text.length > CHAT_MAX_CHARS * 2) return null;
    out.push({ role, content: text });
  }
  if (out[out.length - 1].role !== "user" || out[out.length - 1].content.length > CHAT_MAX_CHARS) return null;
  return out;
}

export async function chat(messages: ChatMessage[]): Promise<ChatOutcome> {
  if (!process.env.OPENAI_API_KEY) return { ok: false, message: "AI 도우미가 아직 준비되지 않았어요." };
  if (await tooMany("chat", PER_IP_LIMIT, 60_000)) {
    return { ok: false, message: "질문이 너무 많아요. 1분 뒤에 다시 물어봐 주세요." };
  }
  if (overLimit("chat:all", GLOBAL_LIMIT, 60 * 60 * 1000)) {
    console.error("챗봇: 서버 전체 시간당 OpenAI 호출 한도에 닿았습니다.");
    return { ok: false, message: "지금은 질문이 많아요. 잠시 후 다시 시도해 주세요." };
  }

  try {
    const motions = await getBuyerMotions();
    const catalog = motions
      .map(
        (m) =>
          `- ${m.name} (${m.site ? `${SITE_LABEL[m.site]} 현장, ` : ""}${formatWon(m.price)}, 지원 로봇: ${m.supportedRobots.join("·")}): ${m.description}`,
      )
      .join("\n");
    const completion = await getClient().chat.completions.create({
      model: MODEL,
      reasoning_effort: "low",
      max_completion_tokens: 1500,
      messages: [
        { role: "system", content: `${SYSTEM_PROMPT}\n\n지금 판매 중인 동작 목록:\n${catalog || "(없음)"}` },
        ...messages,
      ],
    });
    const choice = completion.choices[0];
    const reply = choice?.message.content?.trim();
    if (!reply || choice.message.refusal) return { ok: false, message: "답을 만들지 못했어요. 다르게 물어봐 주세요." };
    return { ok: true, reply };
  } catch (error) {
    if (error instanceof OpenAI.APIError) console.error(`챗봇: API 오류 ${error.status}`, error.message);
    else console.error("챗봇: 처리 중 오류", error);
    return { ok: false, message: "AI 도우미가 잠시 응답하지 않아요. 잠시 후 다시 시도해 주세요." };
  }
}
