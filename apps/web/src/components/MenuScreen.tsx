"use client";

import { useEffect, useRef, useState } from "react";
import { Search, Plus, ChevronRight, AlertCircle, RefreshCw, ShoppingBag } from "lucide-react";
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
    isNaN(product.stock) ||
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
      text: `Sắp hết · Còn ${product.stock} ly`,
      className: "bg-[#984507] text-white border border-amber-400/50",
      isOutOfStock: false,
    };
  }

  return {
    text: `Còn ${product.stock} ly`,
    className: "bg-[#046348] text-white border border-emerald-400/40",
    isOutOfStock: false,
  };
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
    !isNaN(stock) &&
    stock >= 0;
  const isMaxInCart =
    product.recipeCapacity === undefined && isStockKnown && typeof stock === "number" && cartCount > 0 && cartCount >= stock;
  const imgSrc = getProductImage(product);
  const numPrice = Number(product.price);

  return (
    <article
      className="productCard group bg-white border border-[#EFE8DF] rounded-2xl overflow-hidden shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-300 flex flex-col relative"
    >
      {/* Image Container */}
      <div
        className="relative overflow-hidden bg-[#EFE8DF] aspect-[4/3] cursor-pointer"
        onClick={() => onOpenDetail(product)}
      >
        {!imgLoaded && !imgError && <div className="absolute inset-0 skeleton" />}
        {imgError ? (
          <div className="w-full h-full flex flex-col items-center justify-center bg-[#FAF6F0] text-[#6B4235] p-3 text-center">
            <span className="text-xs font-bold leading-snug">{product.name}</span>
          </div>
        ) : (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={imgSrc}
            alt={product.name}
            className={`w-full h-full object-cover transition-all duration-500 group-hover:scale-105 ${
              imgLoaded ? "opacity-100" : "opacity-0"
            } ${isOutOfStock ? "grayscale opacity-50" : ""}`}
            onLoad={() => setImgLoaded(true)}
            onError={() => {
              setImgError(true);
              setImgLoaded(true);
            }}
          />
        )}

        {/* Stock Badge - Top Left */}
        <span
          className={`stockBadge absolute top-2.5 left-2.5 z-10 text-[10px] sm:text-[11px] font-bold px-2.5 py-0.5 rounded-full shadow backdrop-blur-sm tracking-wide ${badgeInfo.className}`}
        >
          {badgeInfo.text}
        </span>

        {/* Cart Quantity Badge - Top Right (When item is in cart) */}
        {cartCount > 0 && (
          <span
            className="cartBadge absolute top-2.5 right-2.5 z-10 bg-[#3D261D]/90 text-[#FAF6F0] text-[10px] sm:text-[11px] font-bold px-2.5 py-0.5 rounded-full border border-white/20 shadow backdrop-blur-sm flex items-center gap-1"
          >
            <ShoppingBag size={11} className="text-[#C28D58]" />
            <span>Trong giỏ: {cartCount}</span>
          </span>
        )}
      </div>

      {/* Content */}
      <div className="p-3.5 sm:p-4 flex flex-col gap-2 flex-1">
        <div
          className="cursor-pointer"
          onClick={() => onOpenDetail(product)}
        >
          <h3 className="font-bold text-[#3D261D] text-sm sm:text-base leading-tight line-clamp-1 group-hover:text-[#C28D58] transition-colors">
            {product.name}
          </h3>
          <p className="text-[#6B4235] text-xs mt-1 line-clamp-2 leading-relaxed">
            {product.description || "Hương vị thơm ngon hảo hạng từ nguồn nguyên liệu chọn lọc của BrewLite."}
          </p>
        </div>

        {/* Pricing & Actions */}
        <div className="flex flex-wrap items-center justify-between gap-1 mt-auto pt-2 border-t border-[#FAF6F0]">
          <div>
            <span className="font-extrabold text-espresso text-base sm:text-lg">
              {formatVND(numPrice)}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {/* Detail button */}
            <button
              type="button"
              onClick={() => onOpenDetail(product)}
              className="flex items-center gap-0.5 text-[#3D261D] min-h-11 text-xs font-bold hover:text-espresso-muted px-2 py-1 rounded-xl hover:bg-[#FAF6F0] transition-colors"
            >
              <span>Chi tiết</span>
              <ChevronRight size={13} />
            </button>

            {/* Quick add button */}
            <button
              type="button"
              disabled={!isStockKnown || isOutOfStock || isMaxInCart}
              onClick={(e) => {
                e.stopPropagation();
                onQuickAdd(product);
              }}
              title={
                !isStockKnown
                  ? "Chưa rõ tồn kho"
                  : isOutOfStock
                  ? "Hết hàng"
                  : isMaxInCart
                  ? "Đã chọn tối đa số lượng tồn kho"
                  : "Thêm nhanh"
              }
              aria-label={
                !isStockKnown
                  ? `Chưa rõ tồn kho của ${product.name}`
                  : isOutOfStock
                  ? `${product.name} đã hết hàng`
                  : isMaxInCart
                  ? `Đã đạt giới hạn tồn kho của ${product.name}`
                  : `Thêm nhanh ${product.name} vào giỏ`
              }
              className={`w-11 h-11 rounded-xl flex items-center justify-center transition-all duration-200 shrink-0 shadow-sm ${
                !isStockKnown || isOutOfStock || isMaxInCart
                  ? "bg-gray-200 text-gray-400 cursor-not-allowed"
                  : "bg-[#3D261D] hover:bg-[#C28D58] text-white active:scale-90"
              }`}
            >
              <Plus size={16} strokeWidth={2.5} />
            </button>
          </div>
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
  const [isSearchFocused, setIsSearchFocused] = useState(false);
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

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
      <div className="mb-5 flex flex-wrap items-baseline justify-between gap-3">
        <h1 className="text-3xl font-extrabold tracking-tight text-espresso">Thực đơn</h1>
        <p role="status" className="text-sm text-espresso-muted">
          {loading ? "Đang tải thực đơn…" : !error && `${products.length} món`}
        </p>
      </div>
          {/* Search Bar with searchbox role */}
          <div className={`relative mb-5 transition-all duration-200 ${isSearchFocused ? "scale-[1.01]" : ""}`}>
            <Search
              size={18}
              className="absolute left-4 top-1/2 -translate-y-1/2 text-[#C28D58] pointer-events-none"
              strokeWidth={2.5}
            />
            <input
              type="text"
              role="searchbox"
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              onFocus={() => setIsSearchFocused(true)}
              onBlur={() => setIsSearchFocused(false)}
              placeholder="Tìm tên đồ uống"
              aria-label="Tìm kiếm đồ uống"
              className="w-full bg-white border border-[#EFE8DF] rounded-2xl pl-11 pr-10 py-3 text-sm text-[#3D261D] placeholder:text-espresso-muted shadow-sm focus:outline-none focus:border-[#C28D58] focus:shadow-md transition-all duration-200"
            />
            {search && (
              <button
                onClick={() => onSearchChange("")}
                aria-label="Xóa tìm kiếm"
                className="absolute right-1 top-1/2 -translate-y-1/2 text-[#6B4235] hover:text-[#EF4444] transition-colors text-xl leading-none w-10 h-10 flex items-center justify-center rounded-full hover:bg-[#FAF6F0]"
              >
                ×
              </button>
            )}
          </div>

          {/* Category Pills */}
          <div ref={filters} role="group" aria-label="Nhóm món" className="flex gap-2 overflow-x-auto p-1 mb-5">
            {categories.map((cat) => (
              <button
                key={cat}
                aria-pressed={selectedCategory === cat}
                onClick={() => onCategoryChange(cat)}
                className={`min-h-11 shrink-0 px-4 py-2 rounded-full text-sm font-bold transition-all duration-200 ${
                  selectedCategory === cat
                    ? "bg-[#3D261D] text-[#FAF6F0] shadow-sm scale-105"
                    : "bg-white border border-[#EFE8DF] text-[#6B4235] hover:border-[#C28D58] hover:text-[#3D261D]"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
      {/* Loading Skeleton */}
      {loading && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="bg-white border border-[#EFE8DF] rounded-2xl overflow-hidden shadow-sm flex flex-col">
              <div className="aspect-[4/3] skeleton" />
              <div className="p-4 space-y-3">
                <div className="h-4 bg-[#EFE8DF] rounded-md skeleton w-3/4" />
                <div className="h-3 bg-[#EFE8DF] rounded-md skeleton w-full" />
                <div className="h-5 bg-[#EFE8DF] rounded-md skeleton w-1/3 pt-2" />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Error state */}
      {!loading && error && (
        <div className="bg-white border border-[#EF4444]/20 rounded-3xl p-8 text-center max-w-md mx-auto my-8 shadow-sm">
          <AlertCircle size={40} className="text-[#EF4444] mx-auto mb-3" />
          <h3 className="font-extrabold text-[#3D261D] text-lg mb-1">Không thể tải thực đơn</h3>
          <p className="text-[#6B4235] text-sm mb-5 leading-relaxed">{error}</p>
          <button
            onClick={onRetry}
            className="inline-flex items-center gap-2 bg-[#3D261D] hover:bg-[#C28D58] text-white px-5 py-2.5 rounded-2xl font-bold text-xs transition-colors shadow"
          >
            <RefreshCw size={14} />
            <span>Thử lại</span>
          </button>
        </div>
      )}

      {/* Empty state */}
      {!loading && !error && products.length === 0 && (
        <div className="bg-white border border-[#EFE8DF] rounded-3xl p-10 text-center max-w-md mx-auto my-8 shadow-sm">
          <div className="w-16 h-16 bg-[#FAF6F0] rounded-full flex items-center justify-center mx-auto mb-3 text-[#C28D58]">
            <Search size={28} />
          </div>
          <h3 className="font-extrabold text-[#3D261D] text-lg mb-1">Không tìm thấy đồ uống phù hợp</h3>
          <p className="text-[#6B4235] text-xs leading-relaxed mb-4">
            Vui lòng thử tìm kiếm với từ khóa khác hoặc chọn lại danh mục đồ uống.
          </p>
          <button
            onClick={() => {
              onSearchChange("");
              onCategoryChange("Tất cả");
            }}
            className="min-h-11 text-sm font-bold text-espresso-muted underline"
          >
            Xóa bộ lọc tìm kiếm
          </button>
        </div>
      )}

      {/* Product Grid */}
      {!loading && !error && products.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
          {products.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              onOpenDetail={onOpenProduct}
              onQuickAdd={onQuickAdd}
              cartCount={cartCounts[product.id] || 0}
            />
          ))}
        </div>
      )}
    </div>
  );
}
