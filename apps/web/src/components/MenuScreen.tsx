"use client";

import { useEffect, useRef, useState } from "react";
import { Search, Plus, ChevronRight, X, RefreshCw, ShoppingBag } from "lucide-react";
import { formatVND } from "./Header";

export interface Product {
  id: number;
  name: string;
  description: string;
  price: number | string;
  imageUrl?: string | null;
  isAvailable: boolean;
  stock?: number;
  categoryName?: string | null;
  categoryId?: number | null;
  recipeCapacity?: number;
  version?: number;
}

export const CATEGORIES = [
  "Tất cả",
  "Cà phê truyền thống",
  "Espresso & Cold Brew",
  "Matcha & Cacao",
  "Trà trái cây",
  "Bánh ngọt",
];

export const fallbackImages = {
  coffee: "/products/coffee-001.jpg",
  tea: "/products/tea-001.jpg",
  matcha: "https://images.unsplash.com/photo-1536256263959-770b48d82b0a?auto=format&fit=crop&w=800&q=80",
  cacao: "https://images.unsplash.com/photo-1517701604599-bb29b565090c?auto=format&fit=crop&w=800&q=80",
  pastry: "/products/bakery-001.jpg",
  water: "https://images.unsplash.com/photo-1548839140-29a749e1cf4d?auto=format&fit=crop&w=800&q=80",
};

export function getProductImage(product: Product): string {
  if (product.imageUrl && product.imageUrl.startsWith("http")) {
    return product.imageUrl;
  }
  const details = `${product.name} ${product.description}`.toLowerCase();
  if (/matcha|trà xanh/.test(details)) return fallbackImages.matcha;
  if (/croissant|bánh|pastry|cake|cookie/.test(details)) return fallbackImages.pastry;
  if (/trà|tea|đào|vải|chanh|cam/.test(details)) return fallbackImages.tea;
  if (/cacao|chocolate/.test(details)) return fallbackImages.cacao;
  if (/nước|water/.test(details)) return fallbackImages.water;
  return fallbackImages.coffee;
}

export interface StockBadgeInfo {
  text: string;
  className: string;
  isOutOfStock: boolean;
}

/** Display only: inventory and price continue to come from the server. */
export function menuUnit(name: string) {
  if (/^(bánh\s|croissant|cookie|pastry)/i.test(name.trim())) return "cái";
  if (/^nước suối/i.test(name.trim())) return "chai";
  return "ly";
}

/**
 * Display logic for product inventory badges:
 * - stock > 10 and isAvailable=true: "Còn X ly", neutral green styling.
 * - stock from 1 to 10: "Sắp hết · Còn X ly", amber styling.
 * - stock === 0 or isAvailable=false: "Hết hàng", red styling and subdued image.
 * - Missing or invalid stock: show "Chưa rõ tồn kho" and do not invent an available quantity.
 */
export function getStockBadgeInfo(product: Product): StockBadgeInfo {
  if (
    product.stock === undefined ||
    product.stock === null ||
    typeof product.stock !== "number" ||
    !Number.isFinite(product.stock) ||
    product.stock < 0
  ) {
    return {
      text: "Chưa rõ tồn kho",
      className: "bg-stone-800/85 text-stone-200 border border-stone-600/40",
      isOutOfStock: false,
    };
  }

  if (!product.isAvailable || product.stock === 0) {
    return {
      text: "Hết hàng",
      className: "bg-[#B91C1C] text-white border border-red-400/50",
      isOutOfStock: true,
    };
  }

  if (product.stock >= 1 && product.stock <= 10) {
    return {
      text: `Sắp hết · Còn ${product.stock} ${menuUnit(product.name)}`,
      className: "bg-[#984507] text-white border border-amber-400/50",
      isOutOfStock: false,
    };
  }

  return {
    text: `Còn ${product.stock} ${menuUnit(product.name)}`,
    className: "bg-[#046348] text-white border border-emerald-400/40",
    isOutOfStock: false,
  };
}

export function canOrder(product: Product) {
  return product.isAvailable && typeof product.stock === "number" && Number.isFinite(product.stock) && product.stock > 0;
}

export interface ProductCardProps {
  product: Product;
  onOpenDetail: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
  cartCount?: number;
}

export function ProductCard({
  product,
  onOpenDetail,
  onQuickAdd,
  cartCount = 0,
}: ProductCardProps) {
  const [imgLoaded, setImgLoaded] = useState(false);
  const [imgError, setImgError] = useState(false);
  const badgeInfo = getStockBadgeInfo(product);
  const isOutOfStock = badgeInfo.isOutOfStock;
  const stock = product.stock;
  const isStockKnown =
    typeof stock === "number" &&
    Number.isFinite(stock) &&
    stock >= 0;
  const isMaxInCart =
    product.recipeCapacity === undefined && isStockKnown && typeof stock === "number" && cartCount > 0 && cartCount >= stock;
  const imgSrc = getProductImage(product);
  const numPrice = Number(product.price);

  const disabled = !isStockKnown || isOutOfStock || isMaxInCart;
  const addLabel = !isStockKnown ? `Chưa rõ tồn kho của ${product.name}`
    : isOutOfStock ? `${product.name} đã hết hàng`
    : isMaxInCart ? `Đã đạt giới hạn tồn kho của ${product.name}`
    : `Thêm nhanh ${product.name} vào giỏ`;

  return (
    <article className="productCard cafe-row" data-unavailable={!isStockKnown || isOutOfStock}>
      <div className="cafe-thumb">
        {!imgLoaded && !imgError && <div className="absolute inset-0 skeleton" />}
        {imgError ? <span>{product.name}</span> : (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img src={imgSrc} alt={product.name} onLoad={() => setImgLoaded(true)} onError={() => setImgError(true)} />
        )}
      </div>
      <div className="cafe-product">
        <div className="cafe-line">
          <h3>{product.name}</h3>
          <strong>{formatVND(numPrice)}</strong>
        </div>
        {product.description && <p>{product.description}</p>}
        <div className="cafe-inventory">
          <span className="stockBadge">
            <span aria-hidden className={badgeInfo.className} />{badgeInfo.text}
          </span>
          {cartCount > 0 && <span className="cartBadge">
            <ShoppingBag size={13} aria-hidden />Trong giỏ: {cartCount}
          </span>}
        </div>
        <div className="cafe-row-actions">
          <button type="button" className="cafe-detail" onClick={() => onOpenDetail(product)}
            aria-label={`Chi tiết ${product.name}`}>
            Chi tiết <ChevronRight size={15} aria-hidden />
          </button>
          <button type="button" disabled={disabled} onClick={() => onQuickAdd(product)}
            title={!isStockKnown ? "Chưa rõ tồn kho" : isOutOfStock ? "Hết hàng"
              : isMaxInCart ? "Đã chọn tối đa số lượng tồn kho" : "Thêm nhanh"}
            aria-label={addLabel} className="cafe-add">
            {!disabled && <Plus size={17} strokeWidth={2.3} aria-hidden />}
            {disabled ? (isMaxInCart && !isOutOfStock ? "Đã đủ" : "Tạm ngưng") : "Thêm"}
          </button>
        </div>
      </div>
    </article>
  );
}

interface MenuScreenProps {
  categories?: string[];
  products: Product[];
  loading: boolean;
  error?: string;
  onRetry: () => void;
  search: string;
  onSearchChange: (value: string) => void;
  selectedCategory: string;
  onCategoryChange: (cat: string) => void;
  onOpenProduct: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
  cartCounts?: Record<number, number>;
}

export default function MenuScreen({
  categories = CATEGORIES,
  products,
  loading,
  error,
  onRetry,
  search,
  onSearchChange,
  selectedCategory,
  onCategoryChange,
  onOpenProduct,
  onQuickAdd,
  cartCounts = {},
}: MenuScreenProps) {
  const [availableOnly, setAvailableOnly] = useState(false);
  const filters = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const row = filters.current;
    const selected = row?.querySelector<HTMLButtonElement>('[aria-pressed="true"]');
    if (!row || !selected) return;
    const bounds = row.getBoundingClientRect();
    const item = selected.getBoundingClientRect();
    if (item.left < bounds.left || item.right > bounds.right) {
      row.scrollLeft += item.left - bounds.left - (bounds.width - item.width) / 2;
    }
  }, [selectedCategory, categories.length]);

  const visible = availableOnly ? products.filter(canOrder) : products;
  return (
    <section className="cafe-wrap cafe-menu" aria-labelledby="menu-title">
      <div className="cafe-tools">
        <h1 id="menu-title">Thực đơn</h1>
        <div className="cafe-search">
          <Search size={19} aria-hidden />
          <input type="text" role="searchbox" value={search} onChange={event => onSearchChange(event.target.value)}
            placeholder="Tìm tên món" aria-label="Tìm tên món" />
          {search && <button type="button" onClick={() => onSearchChange("")} aria-label="Xóa tìm kiếm">
            <X size={18} aria-hidden />
          </button>}
        </div>
      </div>
      <div ref={filters} role="group" aria-label="Nhóm món" className="cafe-tabs">
        {categories.map(cat => <button type="button" key={cat} aria-pressed={selectedCategory === cat}
          onClick={() => onCategoryChange(cat)}>{cat}</button>)}
      </div>
      <div className="cafe-results">
        <p role="status">{loading ? "Đang tải thực đơn…" : !error && `${visible.length} món`}</p>
        <label><input type="checkbox" checked={availableOnly} onChange={event => setAvailableOnly(event.target.checked)} />
          Chỉ món còn bán
        </label>
      </div>
      {loading ? (
        <div className="cafe-list" aria-hidden>
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="cafe-row">
              <div className="cafe-thumb skeleton" />
              <div className="space-y-4">
                <div className="h-5 skeleton w-3/4" />
                <div className="h-3 skeleton w-full" />
                <div className="h-4 skeleton w-1/3" />
              </div>
            </div>
          ))}
        </div>
      ) : error ? (
        <div role="alert" className="cafe-empty">
          <h2>Không thể tải thực đơn</h2>
          <p>{error}</p>
          <button type="button" onClick={onRetry} className="cafe-cta">
            <RefreshCw size={16} aria-hidden />Thử lại
          </button>
        </div>
      ) : !visible.length ? (
        <div className="cafe-empty">
          <h2>Không tìm thấy đồ uống phù hợp</h2>
          <p>{availableOnly && products.length ? "Không có món nào đang mở bán trong danh sách này."
            : "Thử tìm tên khác hoặc chọn lại nhóm món."}</p>
          <button type="button" className="cafe-cta" onClick={() => {
            setAvailableOnly(false);
            onSearchChange("");
            onCategoryChange("Tất cả");
          }}>Xóa bộ lọc tìm kiếm</button>
        </div>
      ) : (
        <div className="cafe-list">
          {visible.map(product => <ProductCard key={product.id} product={product} onOpenDetail={onOpenProduct}
            onQuickAdd={onQuickAdd} cartCount={cartCounts[product.id] ?? 0} />)}
        </div>
      )}
    </section>
  );
}
