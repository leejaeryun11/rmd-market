"use client";

// 모든 화면 오른쪽 아래 구석의 AI 도우미(챗봇). 서비스 사용법, 촬영 기준, 판매 중인 동작을 물어볼 수 있다.

import { useEffect, useRef, useState } from "react";

type Message = { role: "user" | "assistant"; content: string };

const MAX_CHARS = 500;
const SUGGESTIONS = ["어떤 동작 데이터가 있어요?", "영상은 어떻게 찍어야 해요?", "구매하면 어떤 파일을 받아요?"];
const GREETING: Message = {
  role: "assistant",
  content: "안녕하세요! R.M.D Market AI 도우미 R.m이에요. 촬영 기준, 판매 중인 동작, 이용 방법을 물어보세요.",
};

export default function ChatWidget() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([GREETING]);
  const [input, setInput] = useState("");
  const [pending, setPending] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);

  // 새 메시지가 오면 맨 아래로 내린다
  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [messages, pending, open]);

  async function send(text: string) {
    const question = text.trim();
    if (!question || pending) return;
    const next: Message[] = [...messages, { role: "user", content: question.slice(0, MAX_CHARS) }];
    setMessages(next);
    setInput("");
    setPending(true);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // 첫 인사말은 화면용이라 보내지 않는다
        body: JSON.stringify({ messages: next.filter((m) => m !== GREETING) }),
      });
      const data = (await res.json()) as { ok: boolean; reply?: string; message?: string };
      setMessages([...next, { role: "assistant", content: data.ok ? data.reply! : (data.message ?? "답을 받지 못했어요.") }]);
    } catch {
      setMessages([...next, { role: "assistant", content: "연결이 끊겼어요. 잠시 후 다시 시도해 주세요." }]);
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="fixed bottom-5 right-5 z-40 flex flex-col items-end gap-3">
      {open && (
        <section
          aria-label="AI 도우미 R.m"
          className="glass neon-top accent-cyan flex h-[30rem] max-h-[75vh] w-[22rem] max-w-[calc(100vw-2.5rem)] flex-col overflow-hidden rounded-2xl bg-slate-50/80"
        >
          <header className="flex items-center justify-between border-b border-black/[0.07] px-4 py-3">
            <div className="flex items-center gap-2">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-600 opacity-60" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-600" />
              </span>
              <span className="font-semibold">R.m</span>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="R.m 닫기"
              className="rounded-md px-2 text-slate-600 hover:bg-white/70 hover:text-slate-900"
            >
              ✕
            </button>
          </header>

          <div ref={listRef} className="flex flex-1 flex-col gap-3 overflow-y-auto px-4 py-3">
            {messages.map((m, i) => (
              <p
                key={i}
                className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-3 py-2 text-sm ${
                  m.role === "user"
                    ? "self-end bg-gradient-to-r from-cyan-500/80 to-violet-500/80 text-white"
                    : "self-start bg-white/70 text-slate-900"
                }`}
              >
                {m.content}
              </p>
            ))}
            {pending && <p className="self-start rounded-2xl bg-white/70 px-3 py-2 text-sm text-slate-600">답을 만드는 중…</p>}
            {messages.length === 1 && !pending && (
              <div className="flex flex-wrap gap-2">
                {SUGGESTIONS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => send(s)}
                    className="rounded-full border border-cyan-600/40 px-3 py-1 text-xs text-cyan-800 hover:bg-cyan-600/10"
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              send(input);
            }}
            className="flex gap-2 border-t border-black/[0.07] p-3"
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              maxLength={MAX_CHARS}
              placeholder="궁금한 것을 물어보세요"
              aria-label="R.m에게 질문"
              className="flex-1 rounded-lg input-glass px-3 py-2 text-sm outline-none"
            />
            <button
              type="submit"
              disabled={pending || input.trim() === ""}
              className="rounded-lg btn-neon px-3 py-2 text-sm font-medium text-white disabled:opacity-50"
            >
              보내기
            </button>
          </form>
        </section>
      )}

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? "R.m 닫기" : "R.m 열기"}
        aria-expanded={open}
        className="btn-neon flex h-14 w-14 items-center justify-center rounded-full text-white"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className="h-7 w-7" aria-hidden>
          <path d="M4 5h16v11H9l-5 4z" />
          <path d="M9 10h.01M12 10h.01M15 10h.01" />
        </svg>
      </button>
    </div>
  );
}
