// 운영자: 판매 상품·패키지 관리 — 구매자에게 파는 개별 동작과 묶음 패키지를 수정·판매 중지·삭제·추가한다

import Link from "next/link";
import { Suspense } from "react";
import RoleGate from "@/app/ui/role-gate";
import NotAdmin from "@/app/admin/ui/not-admin";
import { isAdminRequest } from "@/lib/server/role";
import { getAdminPackages, getAdminProducts } from "@/lib/server/catalog";
import ProductRow from "./ui/product-row";
import PackageEditor from "./ui/package-editor";

export default function ProductsPage() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-8 px-6 py-10">
      <RoleGate role="admin">
        <section className="flex flex-col gap-2">
          <Link href="/admin" className="text-sm text-slate-600 hover:underline">
            ← 운영자 화면
          </Link>
          <p className="eyebrow">판매 상품 관리</p>
          <h1 className="text-2xl font-bold text-neon sm:text-3xl">구매자에게 파는 상품과 패키지를 편집해요</h1>
          <p className="text-sm text-slate-700">
            개별 동작의 이름·설명·가격·지원 로봇·현장을 고치거나 판매를 멈추고 지울 수 있어요. 여러 동작을 묶은 패키지도
            추가·수정·삭제해요.
          </p>
        </section>
        <Suspense fallback={<p className="text-slate-600">불러오는 중…</p>}>
          <Body />
        </Suspense>
      </RoleGate>
    </main>
  );
}

async function Body() {
  if (!(await isAdminRequest())) return <NotAdmin />;
  const [products, packages] = await Promise.all([getAdminProducts(), getAdminPackages()]);
  const choices = products.map((p) => ({ id: p.id, name: p.name, price: p.price, site: p.site }));
  return (
    <>
      <section className="flex flex-col gap-4">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-lg font-semibold">묶음 패키지 ({packages.length})</h2>
        </div>
        <PackageEditor products={choices} />
        {packages.map((p) => (
          <PackageEditor key={p.id} products={choices} pkg={p} />
        ))}
      </section>
      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">판매 중인 개별 상품 ({products.length})</h2>
        {products.length === 0 ? (
          <p className="rounded-xl border border-dashed border-black/10 p-6 text-slate-600">판매 중인 상품이 없어요.</p>
        ) : (
          products.map((p) => <ProductRow key={p.id} product={p} />)
        )}
      </section>
    </>
  );
}
