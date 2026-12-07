"use client";

import Image from "next/image";
import { ArrowRight, ChevronRight } from "lucide-react";
import { getCategory } from "../app/menu/menu-controller.mjs";
import { ProductCard, type Product } from "./MenuScreen";

interface HomeScreenProps {
  products: Product[];
  loading?: boolean;
  error?: string;
  onRetry?: () => void;
  onNavigateToMenu: (category?: string) => void;
  onOpenProduct: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
  cartCounts?: Record<number, number>;
}

export default function HomeScreen({
  products, loading = false, error, onRetry, onNavigateToMenu, onOpenProduct, onQuickAdd, cartCounts = {},
}: HomeScreenProps) {
  const groups = new Map<string, number>();
  for (const product of products) {
    const name = String(getCategory(product));
    const label = !product.categoryName && name === "Cold Brew & Espresso" ? "Espresso & Cold Brew" : name;
    groups.set(label, (groups.get(label) ?? 0) + 1);
  }
  const available = products.filter(item => item.isAvailable && Number(item.stock) > 0);
  const featured = (available.length ? available : products).slice(0, 6);
  const unavailable = products.length > 0 && products.every(item => !item.isAvailable || item.stock === 0);
  return (
    <div className="mx-auto max-w-6xl px-4 pb-8 pt-4 sm:px-6 sm:pt-7">
      <section aria-labelledby="welcome" className="grid overflow-hidden rounded-3xl bg-espresso text-cream md:grid-cols-2">
        <div className="flex flex-col justify-center px-6 py-8 sm:p-10 lg:p-14">
          <h1 id="welcome" className="text-[clamp(1.8rem,4vw,3.55rem)] font-extrabold leading-[1.15] tracking-tight">
            Mỗi ly cà phê,<br /><span className="text-caramel-light">một khoảnh khắc.</span>
          </h1>
          <p className="mb-6 mt-4 max-w-sm text-sm leading-6 text-cream sm:text-base">
            Chọn món, chỉnh vị theo ý bạn và theo dõi đơn đến khi đồ uống sẵn sàng.
          </p>
          <button type="button" onClick={() => onNavigateToMenu()}
            className="inline-flex min-h-12 items-center gap-4 self-start rounded-full bg-cream px-6 text-sm font-bold text-espresso transition-colors hover:bg-caramel-light">
            Khám phá thực đơn <ArrowRight aria-hidden size={18} />
          </button>
        </div>
        <div className="relative aspect-[2/1] md:aspect-auto md:min-h-80">
          <Image src="/products/coffee-001.jpg" alt="Ba người cùng nâng ly cà phê" fill priority
            sizes="(min-width: 1152px) 552px, (min-width: 768px) 50vw, 100vw" className="object-cover" />
        </div>
      </section>
      <div aria-live="polite" className="mt-7">
        {loading ? <p role="status" className="py-6">Đang tải thực đơn…</p> : error ? (
          <div role="alert" className="flex flex-wrap items-center gap-4 rounded-xl bg-cream p-5">
            <p>Chưa tải được thực đơn.</p>
            {onRetry && <button type="button" onClick={onRetry} className="min-h-11 font-bold underline">Thử lại</button>}
          </div>
        ) : !products.length ? <p className="bg-cream p-5">Cửa hàng đang cập nhật thực đơn.</p> :
          unavailable && <p className="border-l-4 border-caramel bg-cream px-4 py-3 text-sm leading-6">
            Hiện chưa có món nào mở bán. Bạn vẫn có thể xem giá và chi tiết từng món.
          </p>}
      </div>
      {!loading && !error && products.length > 0 && <>
        <section aria-labelledby="groups" className="mt-8">
          <h2 id="groups" className="text-xl font-bold tracking-tight sm:text-2xl">Nhóm hương vị chọn lọc</h2>
          <div className="mt-3 grid gap-x-7 sm:grid-cols-2 lg:grid-cols-3">
            {[...groups].map(([name, count]) => (
              <button type="button" key={name} onClick={() => onNavigateToMenu(name)}
                className="group flex min-h-14 items-center gap-3 border-b border-cream-dark py-3 text-left text-sm hover:text-espresso-muted">
                <span className="min-w-0 flex-1 font-bold [overflow-wrap:anywhere]">{name}</span>
                <span className="text-xs text-espresso-muted">{count} món</span>
                <ChevronRight aria-hidden className="transition-transform group-hover:translate-x-1" size={17} />
              </button>
            ))}
          </div>
        </section>
        <section aria-labelledby="featured" className="mt-10">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 id="featured" className="text-xl font-bold tracking-tight sm:text-2xl">{available.length ? "Đang phục vụ" : "Trong thực đơn"}</h2>
            <button type="button" onClick={() => onNavigateToMenu()} className="inline-flex min-h-11 items-center gap-2 text-sm font-bold underline underline-offset-4">
              Xem tất cả <ArrowRight size={16} aria-hidden />
            </button>
          </div>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {featured.map(product => <ProductCard key={product.id} product={product} onOpenDetail={onOpenProduct}
              onQuickAdd={onQuickAdd} cartCount={cartCounts[product.id] ?? 0} />)}
          </div>
        </section>
      </>}
      <footer className="mt-12 flex flex-wrap items-center justify-between gap-3 border-t border-cream-dark pt-6 text-sm text-espresso-muted">
        <strong>BrewLite Coffee</strong>
        <p>Thanh toán thử nghiệm. Bạn sẽ không bị trừ tiền.</p>
      </footer>
    </div>
  );
}
