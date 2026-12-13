"use client";

import Image from "next/image";
import { ArrowRight, ChevronRight } from "lucide-react";
import { getCategory } from "../app/menu/menu-controller.mjs";
import { canOrder, ProductCard, type Product } from "./MenuScreen";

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
  const available = products.filter(canOrder);
  const featured = (available.length ? available : products).slice(0, 6);
  const unavailable = products.length > 0 && products.every(item => !item.isAvailable || item.stock === 0);
  return (
    <div className="cafe-home">
      <section aria-labelledby="welcome" className="cafe-welcome">
        <div className="cafe-wrap">
          <div className="cafe-intro">
            <h1 id="welcome">Mỗi ly cà phê,<br /><span>một khoảnh khắc.</span></h1>
            <p>Chọn món, chỉnh vị và theo dõi đơn đến khi đồ uống sẵn sàng.</p>
            <button type="button" onClick={() => onNavigateToMenu()} className="cafe-cta">
              Khám phá thực đơn <ArrowRight aria-hidden size={19} />
            </button>
          </div>
        </div>
        <div className="cafe-photo">
          <Image src="/products/coffee-001.jpg" alt="Ba người cùng nâng ly cà phê" fill priority unoptimized />
        </div>
      </section>
      <div className="cafe-wrap">
        <div aria-live="polite" className="cafe-notice">
          {loading ? <p role="status">Đang tải thực đơn…</p> : error ? (
            <div role="alert">
              <p>Chưa tải được thực đơn.</p>
              {onRetry && <button type="button" onClick={onRetry}>Thử lại</button>}
            </div>
          ) : !products.length ? <p>Cửa hàng đang cập nhật thực đơn.</p> :
            unavailable && <p>Hiện chưa có món nào mở bán. Bạn vẫn có thể xem giá và chi tiết từng món.</p>}
        </div>
        {!loading && !error && products.length > 0 && (
          <div className="cafe-index">
            <section aria-labelledby="groups">
              <h2 id="groups">Nhóm hương vị chọn lọc</h2>
              <div className="cafe-groups">
                {[...groups].map(([name, count]) => (
                  <button type="button" key={name} onClick={() => onNavigateToMenu(name)}>
                    <span>{name}</span>
                    <small>{count} món</small>
                    <ChevronRight aria-hidden size={17} />
                  </button>
                ))}
              </div>
            </section>
            <section aria-labelledby="featured">
              <div className="cafe-section-title">
                <h2 id="featured">{available.length ? "Đang phục vụ" : "Trong thực đơn"}</h2>
                <button type="button" onClick={() => onNavigateToMenu()}>
                  Xem tất cả <ArrowRight size={16} aria-hidden />
                </button>
              </div>
              <div className="cafe-list">
                {featured.map(product => <ProductCard key={product.id} product={product} onOpenDetail={onOpenProduct}
                  onQuickAdd={onQuickAdd} cartCount={cartCounts[product.id] ?? 0} />)}
              </div>
            </section>
          </div>
        )}
        <footer className="cafe-footer">
          <strong>BrewLite Coffee</strong>
          <p>Thanh toán thử nghiệm. Bạn sẽ không bị trừ tiền.</p>
        </footer>
      </div>
    </div>
  );
}
