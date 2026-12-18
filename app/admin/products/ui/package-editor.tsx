"use client";

// 묶음 패키지 편집기: pkg가 없으면 "새 패키지 추가", 있으면 그 패키지를 수정·판매/숨기기·삭제한다
// 동작은 현장별로 묶어 보여 주고, 고른 동작을 따로 살 때 금액과 패키지 가격을 비교해 보여 준다

import { useMemo, useState, useTransition } from "react";
import { formatWon } from "@/lib/format";
import type { Package } from "@/lib/packages";
import { SITE_LABEL, SITES, type Site } from "@/lib/sites";
import { createPackage, deletePackage, setPackageStatus, updatePackage } from "../actions";

type Choice = { id: string; name: string; price: number; site: Site | null };

export default function PackageEditor({ products, pkg }: { products: Choice[]; pkg?: Package }) {
  const isNew = !pkg;
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(pkg?.name ?? "");
  const [description, setDescription] = useState(pkg?.description ?? "");
  const [site, setSite] = useState<Site | "">(pkg?.site ?? "");
  const [price, setPrice] = useState(pkg ? String(pkg.price) : "");
  const [picked, setPicked] = useState<string[]>(pkg?.motionIds ?? []);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const byId = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const separate = picked.reduce((s, id) => s + (byId.get(id)?.price ?? 0), 0);
  const missing = picked.filter((id) => !byId.has(id)).length; // 판매가 끝난 동작

  function toggle(id: string) {
    setPicked((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]));
  }
  // 현장을 고르면 그 현장 동작을 한 번에 담는다
  function pickSite(s: Site) {
    setSite(s);
    setPicked(products.filter((p) => p.site === s).map((p) => p.id));
    if (!name) setName(`${SITE_LABEL[s]} 패키지`);
  }

  function run(action: () => Promise<{ ok: true } | { ok: false; message: string }>, after?: () => void) {
    setMessage(null);
    start(async () => {
      const r = await action();
      if (!r.ok) setMessage(r.message);
      else after?.();
    });
  }

  const input = { name, description, site, price, motionIds: picked };

  return (
    <article className={`glass rounded-xl p-4 ${isNew ? "neon-top accent-violet" : ""}`}>
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex min-w-0 flex-1 flex-col">
          {isNew ? (
            <span className="font-semibold">＋ 새 패키지 추가</span>
          ) : (
            <>
              <span className="flex items-center gap-2 font-semibold">
                {pkg.name}
                <span className={`rounded-full px-2 py-0.5 text-xs ${pkg.status === "on_sale" ? "bg-emerald-500/15 text-emerald-700" : "bg-black/5 text-slate-600"}`}>
                  {pkg.status === "on_sale" ? "판매 중" : "숨김"}
                </span>
              </span>
              <span className="text-xs text-slate-600">
                {pkg.site ? SITE_LABEL[pkg.site] : "여러 현장"} · 동작 {pkg.motionIds.length}개 · {formatWon(pkg.price)}
              </span>
            </>
          )}
        </div>
        <button type="button" onClick={() => setOpen((o) => !o)} className="rounded-lg border border-black/10 px-3 py-1.5 text-sm hover:bg-white/80">
          {open ? "닫기" : isNew ? "만들기" : "수정"}
        </button>
        {!isNew && (
          <>
            <button
              type="button"
              disabled={pending}
              onClick={() => run(() => setPackageStatus(pkg.id, pkg.status !== "on_sale"))}
              className="rounded-lg border border-black/10 px-3 py-1.5 text-sm hover:bg-white/80 disabled:opacity-50"
            >
              {pkg.status === "on_sale" ? "숨기기" : "판매하기"}
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => {
                if (confirm(`'${pkg.name}' 패키지를 지울까요? 담긴 동작들은 그대로 남아요.`)) run(() => deletePackage(pkg.id));
              }}
              className="rounded-lg border border-rose-400/40 px-3 py-1.5 text-sm text-rose-700 hover:bg-rose-500/10 disabled:opacity-50"
            >
              삭제
            </button>
          </>
        )}
      </div>

      {open && (
        <div className="mt-4 flex flex-col gap-3 border-t border-black/[0.07] pt-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-sm font-medium">
              패키지 이름
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="예: 병원 돌봄 패키지" className="rounded-lg input-glass px-3 py-2 font-normal outline-none" />
            </label>
            <label className="flex flex-col gap-1 text-sm font-medium">
              패키지 가격 (원)
              <input value={price} inputMode="numeric" onChange={(e) => setPrice(e.target.value)} placeholder={separate ? `따로 사면 ${formatWon(separate)}` : "예: 300000"} className="rounded-lg input-glass px-3 py-2 font-normal outline-none" />
            </label>
            <label className="flex flex-col gap-1 text-sm font-medium sm:col-span-2">
              설명
              <textarea value={description} rows={2} onChange={(e) => setDescription(e.target.value)} className="rounded-lg input-glass px-3 py-2 font-normal outline-none" />
            </label>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="font-medium">현장</span>
            <button type="button" onClick={() => setSite("")} className={`rounded-full border px-3 py-1 text-xs ${site === "" ? "border-cyan-700/50 bg-cyan-600/15" : "border-black/10"}`}>
              여러 현장
            </button>
            {SITES.map((s) => (
              <button key={s} type="button" onClick={() => pickSite(s)} className={`rounded-full border px-3 py-1 text-xs ${site === s ? "border-cyan-700/50 bg-cyan-600/15" : "border-black/10"}`}>
                {SITE_LABEL[s]} 전부 담기
              </button>
            ))}
          </div>
          <fieldset className="grid max-h-64 gap-1 overflow-y-auto rounded-lg border border-black/[0.07] bg-white/50 p-2 sm:grid-cols-2">
            <legend className="sr-only">담을 동작</legend>
            {products.map((p) => (
              <label key={p.id} className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1 text-sm hover:bg-white/80">
                <input type="checkbox" checked={picked.includes(p.id)} onChange={() => toggle(p.id)} />
                <span className="flex-1">{p.name}</span>
                <span className="text-xs text-slate-600">
                  {p.site ? SITE_LABEL[p.site] : ""} · {formatWon(p.price)}
                </span>
              </label>
            ))}
          </fieldset>
          <p className="text-xs text-slate-600">
            고른 동작 {picked.length}개 · 따로 사면 {formatWon(separate)}
            {Number(price) > 0 && separate > 0 && ` · 패키지 할인 ${Math.round((1 - Number(price) / separate) * 100)}%`}
            {missing > 0 && ` · 판매가 끝난 동작 ${missing}개는 구매자에게 안 보여요`}
          </p>
          <button
            type="button"
            disabled={pending}
            onClick={() =>
              run(
                () => (isNew ? createPackage(input) : updatePackage(pkg.id, input)),
                () => {
                  setOpen(false);
                  if (isNew) {
                    setName("");
                    setDescription("");
                    setSite("");
                    setPrice("");
                    setPicked([]);
                  }
                },
              )
            }
            className="self-start rounded-lg btn-neon px-4 py-2 text-sm font-medium disabled:opacity-50"
          >
            {pending ? "저장 중…" : isNew ? "패키지 추가" : "저장"}
          </button>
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
