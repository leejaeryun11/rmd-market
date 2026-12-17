// 뜻으로 찾는 검색 (PRD must 2): 판매 중인 동작 목록과 검색어를 OpenAI에 보내, 맞는 동작 id만 받는다.
// API 키는 서버에서만 쓴다 (CLAUDE.md 규칙). 키는 환경 변수 OPENAI_API_KEY에서 SDK가 읽는다.

import "server-only";
import OpenAI from "openai";
import { getBuyerMotions } from "./motions";
import { overLimit, tooMany } from "./rate-limit";
import { MAX_SEARCH_RESULTS, pickSearchResults } from "@/lib/search";
import type { BuyerMotion } from "@/lib/motion";

export type SearchOutcome =
  | { ok: true; motions: BuyerMotion[] }
  | { ok: false; message: string };

// 검색에 쓰는 모델: 간단한 고르기 작업이라 빠르고 저렴한 모델을 쓴다
const MODEL = "gpt-5.4-mini";

const SYSTEM_PROMPT = `당신은 로봇 학습용 동작 데이터 장터의 검색 도우미입니다.
구매자의 검색어와 판매 중인 동작 목록(id, 이름, 설명)을 받습니다.
검색어의 뜻과 맞는 동작의 id만 골라, 관련도가 높은 순서로 최대 ${MAX_SEARCH_RESULTS}개 돌려주세요.

규칙:
- 관련도는 동작 이름과 설명이 검색어의 뜻과 가까운 정도로 매깁니다.
- 영어로 쓰거나 띄어쓰기·오타가 있어도 뜻이 같으면 찾아 줍니다. 예: "pick cup", "컵잡기" → "컵 집기".
- 뜻이 맞는 동작이 없으면 빈 목록을 돌려줍니다. 비슷해 보이는 다른 동작을 억지로 끼워 넣지 않습니다.
- 목록에 있는 id만 씁니다. id를 지어내지 않습니다.`;

// 응답 모양을 정해 둔다 (구조화된 출력)
const OUTPUT_SCHEMA = {
  type: "object",
  properties: {
    ids: { type: "array", items: { type: "string" } },
  },
  required: ["ids"],
  additionalProperties: false,
};

// 응답을 기다리는 최대 시간과 재시도 횟수. SDK 기본값(10분, 2번 재시도)이면 검색 화면이 오래 멈출 수 있어,
// 최악에도 1분 안에 결과나 안내가 나오도록 줄인다 (PRD 3번: 찾기까지 1분 이내)
const TIMEOUT_MS = 20_000;
const MAX_RETRIES = 1;

// 요금 폭증을 막는 장치 (보안 점검 C8b). 로그인 없이 누구나 검색할 수 있으므로:
// - 같은 검색어는 10분 동안 저장해 둔 결과를 다시 써서 OpenAI를 부르지 않는다
// - 한 접속 주소는 1분에 10번, 서버 전체는 1시간에 300번까지만 OpenAI를 부른다
// OpenAI 관리 화면의 월 사용 한도(하드 리밋)도 함께 정해 두어야 한다
const CACHE_MS = 10 * 60 * 1000;
const CACHE_MAX = 500;
const PER_IP_LIMIT = 10;
const PER_IP_WINDOW_MS = 60 * 1000;
const GLOBAL_LIMIT = 300;
const GLOBAL_WINDOW_MS = 60 * 60 * 1000;
const BUSY_MESSAGE = "검색 요청이 너무 많아요. 잠시 후 다시 시도해 주세요.";

const cache = new Map<string, { at: number; ids: string[] }>();

function cacheKey(query: string): string {
  return query.toLowerCase().replace(/\s+/g, " ");
}

function readCache(query: string): string[] | null {
  const hit = cache.get(cacheKey(query));
  if (!hit || Date.now() - hit.at > CACHE_MS) return null;
  return hit.ids;
}

function writeCache(query: string, ids: string[]) {
  cache.delete(cacheKey(query));
  cache.set(cacheKey(query), { at: Date.now(), ids });
  if (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value!);
}

let client: OpenAI | null = null;
function getClient(): OpenAI {
  client ??= new OpenAI({ timeout: TIMEOUT_MS, maxRetries: MAX_RETRIES });
  return client;
}

export async function searchMotions(query: string): Promise<SearchOutcome> {
  if (!process.env.OPENAI_API_KEY) {
    return { ok: false, message: "검색 기능이 아직 준비되지 않았어요. (OpenAI API 키가 설정되지 않음)" };
  }

  const motions = await getBuyerMotions();
  if (motions.length === 0) return { ok: true, motions: [] };

  const catalog = motions.map((m) => ({ id: m.id, name: m.name, description: m.description }));
  const byId = new Map(motions.map((m) => [m.id, m]));

  // 저장해 둔 결과가 있으면 그대로 쓴다 (그사이 판매가 끝난 동작은 뺀다)
  const cached = readCache(query);
  if (cached) return { ok: true, motions: cached.flatMap((id) => byId.get(id) ?? []) };

  if (await tooMany("search", PER_IP_LIMIT, PER_IP_WINDOW_MS)) return { ok: false, message: BUSY_MESSAGE };
  if (overLimit("search:all", GLOBAL_LIMIT, GLOBAL_WINDOW_MS)) {
    console.error("검색: 서버 전체 시간당 OpenAI 호출 한도에 닿았습니다.");
    return { ok: false, message: BUSY_MESSAGE };
  }

  try {
    const completion = await getClient().chat.completions.create({
      model: MODEL,
      reasoning_effort: "low", // 빠르게 답하도록 생각 깊이를 낮춘다
      response_format: {
        type: "json_schema",
        json_schema: { name: "search_result", schema: OUTPUT_SCHEMA, strict: true },
      },
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        {
          role: "user",
          content: `판매 중인 동작 목록:\n${JSON.stringify(catalog)}\n\n검색어: ${JSON.stringify(query)}`,
        },
      ],
    });

    const choice = completion.choices[0];
    if (!choice || choice.finish_reason !== "stop" || choice.message.refusal || !choice.message.content) {
      return { ok: false, message: "검색에 실패했어요. 잠시 후 다시 시도해 주세요." };
    }

    const parsed = JSON.parse(choice.message.content) as { ids?: unknown };
    const ids = pickSearchResults(parsed.ids, catalog.map((m) => m.id));
    writeCache(query, ids);
    return { ok: true, motions: ids.map((id) => byId.get(id)!) };
  } catch (error) {
    if (error instanceof OpenAI.AuthenticationError) {
      console.error("검색: OpenAI API 키가 올바르지 않습니다.");
    } else if (error instanceof OpenAI.RateLimitError) {
      console.error("검색: 요청이 너무 많거나 사용 한도를 넘었습니다.");
    } else if (error instanceof OpenAI.APIError) {
      console.error(`검색: API 오류 ${error.status}`, error.message);
    } else {
      console.error("검색: 처리 중 오류", error);
    }
    return { ok: false, message: "검색에 실패했어요. 잠시 후 다시 시도해 주세요." };
  }
}
