// 현장 분류 AI: 동작 이름·설명과 움직임 요약을 보고 가정·공장·병원·공통 동작 중 하나로 나눈다.
// API 키는 서버에서만 쓴다 (CLAUDE.md 규칙). 원본 영상과 영상 제공자 이름은 보내지 않는다.
// AI를 쓸 수 없으면 낱말 규칙(lib/sites.ts guessSite)으로 나눈다.

import "server-only";
import OpenAI from "openai";
import { overLimit } from "./rate-limit";
import { guessSite, isSite, SITE_DESCRIPTION, SITES, type Site } from "@/lib/sites";

const MODEL = "gpt-5.4-mini";
const TIMEOUT_MS = 15_000;
// 운영자만 부르지만, 요금 폭증을 막으려고 서버 전체 1시간에 200번까지만 AI를 부른다
const GLOBAL_LIMIT = 200;

const SYSTEM_PROMPT = `당신은 로봇 학습용 동작 데이터를 쓰이는 현장별로 나누는 분류기입니다.
동작 이름, 설명, 움직임 요약을 보고 이 동작을 배울 로봇이 가장 많이 일할 현장을 하나 고릅니다.
- home(가정): ${SITE_DESCRIPTION.home}
- factory(공장): ${SITE_DESCRIPTION.factory}
- hospital(병원): ${SITE_DESCRIPTION.hospital}
- common(공통 동작): ${SITE_DESCRIPTION.common}
한 현장에만 해당한다고 보기 어려운 기본 동작이면 common을 고릅니다. reason은 한국어 한 문장으로 씁니다.`;

const OUTPUT_SCHEMA = {
  type: "object",
  properties: {
    site: { type: "string", enum: [...SITES] },
    reason: { type: "string" },
  },
  required: ["site", "reason"],
  additionalProperties: false,
};

export type SiteResult = { site: Site; reason: string; byAi: boolean };

let client: OpenAI | null = null;
function getClient(): OpenAI {
  client ??= new OpenAI({ timeout: TIMEOUT_MS, maxRetries: 1 });
  return client;
}

export async function classifySite(name: string, description: string, summary: string): Promise<SiteResult> {
  const fallback = (why: string): SiteResult => ({ site: guessSite(`${name} ${description}`), reason: why, byAi: false });
  if (!process.env.OPENAI_API_KEY) return fallback("AI를 쓸 수 없어 낱말 규칙으로 나눴어요.");
  if (overLimit("site-ai:all", GLOBAL_LIMIT, 60 * 60 * 1000)) return fallback("AI 호출이 많아 낱말 규칙으로 나눴어요.");

  try {
    const completion = await getClient().chat.completions.create({
      model: MODEL,
      reasoning_effort: "low",
      response_format: { type: "json_schema", json_schema: { name: "site_result", schema: OUTPUT_SCHEMA, strict: true } },
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        {
          role: "user",
          content: JSON.stringify({ name: name.slice(0, 100), description: description.slice(0, 500), summary }),
        },
      ],
    });
    const choice = completion.choices[0];
    const content = choice?.message.content;
    if (!content || choice.finish_reason !== "stop" || choice.message.refusal) return fallback("AI가 답하지 않아 낱말 규칙으로 나눴어요.");
    const parsed = JSON.parse(content) as { site?: unknown; reason?: unknown };
    if (!isSite(parsed.site)) return fallback("AI 답이 올바르지 않아 낱말 규칙으로 나눴어요.");
    const reason = typeof parsed.reason === "string" ? parsed.reason.slice(0, 200) : "";
    return { site: parsed.site, reason, byAi: true };
  } catch (error) {
    if (error instanceof OpenAI.APIError) console.error(`현장 분류: API 오류 ${error.status}`, error.message);
    else console.error("현장 분류: 처리 중 오류", error);
    return fallback("AI가 응답하지 않아 낱말 규칙으로 나눴어요.");
  }
}
