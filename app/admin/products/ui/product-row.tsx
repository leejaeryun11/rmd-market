"use client";

// 판매 중인 개별 상품 한 줄: 펼쳐서 수정하고, 판매 중지·삭제한다

import { useState, useTransition } from "react";
import { formatWon } from "@/lib/format";
import { SITE_LABEL, SITES, type Site } from "@/lib/sites";
import type { AdminProduct } from "@/lib/server/catalog";
import { deleteProduct, stopSale, updateProduct } from "../actions";

export default function ProductRow({ product }: { product: AdminProduct }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(product.name);
  const [description, setDescription] = useState(product.description);
  const [price, setPrice] = useState(String(product.price));
  const [robots, setRobots] = useState(product.supportedRobots.join(", "));
  const [site, setSite] = useState<Site | "">(product.site ?? "");
  const [message, setMessage] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function run(action: () => Promise<{ ok: true } | { ok: false; message: string }>, after?: () => void) {
    setMessage(null);
    start(async () => {
      const r = await action();
      if (!r.ok) setMessage(r.message);
      else after?.();
    });
  }

  return (
    <article className="glass rounded-xl p-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="font-semibold">{product.name}</span>
          <span className="text-xs text-slate-600">
            {product.site ? SITE_LABEL[product.site] : "현장 없음"} · {formatWon(product.price)} · 판매 {product.sales}건 · 제공{" "}
            {product.providerName}
          </span>
        </div>
        <button type="button" onClick={() => setOpen((o) => !o)} className="rounded-lg border border-black/10 px-3 py-1.5 text-sm hover:bg-white/80">
          {open ? "닫기" : "수정"}
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() => {
            if (confirm(`'${product.name}' 판매를 멈출까요? 구매자 목록에서 빠지고 AI 정형화 센터의 판매 승인 대기로 돌아가요.`)) run(() => stopSale(product.id));
          }}
          className="rounded-lg border border-black/10 px-3 py-1.5 text-sm hover:bg-white/80 disabled:opacity-50"
        >
          판매 중지
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() => {
            if (confirm(`'${product.name}'을(를) 완전히 지울까요? 동작 데이터, 판매 기록 ${product.sales}건, 원본 영상이 함께 지워지고 되돌릴 수 없어요.`)) run(() => deleteProduct(product.id));
          }}
          className="rounded-lg border border-rose-400/40 px-3 py-1.5 text-sm text-rose-700 hover:bg-rose-500/10 disabled:opacity-50"
        >
          삭제
        </button>
      </div>
      {open && (
        <div className="mt-4 grid gap-3 border-t border-black/[0.07] pt-4 sm:grid-cols-2">
          <Field label="이름">
            <input value={name} onChange={(e) => setName(e.target.value)} className="rounded-lg input-glass px-3 py-2 outline-none" />
          </Field>
          <Field label="가격 (원)">
            <input value={price} inputMode="numeric" onChange={(e) => setPrice(e.target.value)} className="rounded-lg input-glass px-3 py-2 outline-none" />
          </Field>
          <Field label="설명" wide>
            <textarea value={description} rows={2} onChange={(e) => setDescription(e.target.value)} className="rounded-lg input-glass px-3 py-2 outline-none" />
          </Field>
          <Field label="지원 로봇 (쉼표로 나눠 최대 5개)">
            <input value={robots} onChange={(e) => setRobots(e.target.value)} className="rounded-lg input-glass px-3 py-2 outline-none" />
          </Field>
          <Field label="현장">
            <select value={site} onChange={(e) => setSite(e.target.value as Site)} className="rounded-lg input-glass px-3 py-2 outline-none">
              <option value="">골라 주세요</option>
              {SITES.map((s) => (
                <option key={s} value={s}>
                  {SITE_LABEL[s]}
                </option>
              ))}
            </select>
          </Field>
          <div className="sm:col-span-2">
            <button
              type="button"
              disabled={pending}
              onClick={() => run(() => updateProduct(product.id, { name, description, price, robots, site }), () => setOpen(false))}
              className="rounded-lg btn-neon px-4 py-2 text-sm font-medium disabled:opacity-50"
            >
              {pending ? "저장 중…" : "저장"}
            </button>
          </div>
        </div>
      )}
      {message && (
        <p role="alert" className="mt-2 text-sm text-rose-700">
          {message}
        </p>
      )}
    </article>
  );
}

function Field({ label, wide, children }: { label: string; wide?: boolean; children: React.ReactNode }) {
  return (
    <label className={`flex flex-col gap-1 text-sm font-medium ${wide ? "sm:col-span-2" : ""}`}>
      {label}
      {children}
    </label>
  );
}
