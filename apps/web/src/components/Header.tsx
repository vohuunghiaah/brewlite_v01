"use client";

import { Coffee, ShoppingBag } from "lucide-react";

export type NavView = "home" | "menu" | "orders" | "account";

interface HeaderProps {
  currentView: NavView;
  onNavigate: (view: NavView) => void;
  cartCount: number;
  cartTotal: number;
  onOpenCart: () => void;
  userEmail?: string | null;
  onOpenAuth: () => void;
  onLogout: () => void;
}

export function formatVND(amount: number): string {
  return amount.toLocaleString("vi-VN") + " đ";
}

export default function Header({
  currentView,
  onNavigate,
  cartCount,
  cartTotal,
  onOpenCart,
  userEmail,
  onOpenAuth,
  onLogout,
}: HeaderProps) {
  const cartSummaryLabel = `Giỏ hàng: ${cartCount} món - ${formatVND(cartTotal)}`;

  const nav = [
    ["home", "#top", "Trang chủ"],
    ["menu", "#menu", "Menu"],
    ["orders", "#orders", "Lịch sử"],
    ["account", "#account", "Tài khoản"],
  ] as const;

  return (
    <header className="cafe-header">
      <div className="cafe-wrap cafe-bar">
        <a href="#top" className="cafe-logo" aria-label="BrewLite Coffee"
          onClick={event => { event.preventDefault(); onNavigate("home"); }}>
          <Coffee aria-hidden size={30} strokeWidth={1.75} />
          BrewLite
        </a>
        <nav aria-label="Điều hướng chính" className="cafe-nav">
          {nav.map(([view, href, label]) => {
            const active = currentView === view;
            return (
              <a key={view} href={href} aria-current={active ? "page" : undefined}
                onClick={event => { event.preventDefault(); onNavigate(view); }}
                className={active ? "bg-[#3D261D] !text-[#FAF6F0]" : "!text-[#6B4235]"}>
                <span className={active ? "text-[#FAF6F0]" : "text-[#6B4235]"}>{label}</span>
              </a>
            );
          })}
        </nav>
        <div className="cafe-actions">
          <div className="cafe-auth">
            {userEmail ? <>
              <span title={userEmail}>{userEmail}</span>
              <button type="button" onClick={onLogout}>Đăng xuất</button>
            </> : <button type="button" onClick={onOpenAuth}>Đăng nhập tài khoản</button>}
          </div>
          <button type="button" className="cartSummary cafe-bag" onClick={onOpenCart} aria-label={cartSummaryLabel}>
            <ShoppingBag size={18} aria-hidden />
            <span>Giỏ hàng{cartCount > 0 ? ` (${cartCount})` : ""}</span>
            {cartCount > 0 && <strong>{formatVND(cartTotal)}</strong>}
          </button>
        </div>
      </div>
    </header>
  );
}
