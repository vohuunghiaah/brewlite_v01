'use client';

import { useState } from 'react';
import AuthModal from '../components/AuthModal';
import CartPanel from '../components/CartPanel';
import Footer from '../components/Footer';
import MenuPage from '../components/MenuPage';
import Navbar from '../components/Navbar';
import ToastNotice from '../components/ToastNotice';
import { AuthProvider, useAuth } from '../context/AuthContext';
import { CartProvider, useCart } from '../context/CartContext';
import type { CartItemSelection } from '../types/cart';
import type { Product } from '../types/product';

export default function Home() {
  return (
    <AuthProvider>
      <CartProvider>
        <HomeContent />
      </CartProvider>
    </AuthProvider>
  );
}

function HomeContent() {
  const { addItem, itemCount } = useCart();
  const { user, logout } = useAuth();
  const [notice, setNotice] = useState<string | null>(null);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isAccountOpen, setIsAccountOpen] = useState(false);

  const handleAccountClick = () => {
    if (user) {
      setIsAccountOpen(true);
    } else {
      setIsAuthModalOpen(true);
    }
  };

  const handleNotice = (msg: string) => {
    setNotice(msg);
  };

  const handleQuickAdd = (product: Product) => {
    const selection: CartItemSelection = {
      product,
      size: 'M',
      toppings: [],
      quantity: 1,
    };
    addItem(selection);
    setNotice(`Đã thêm ${product.name} size M vào giỏ hàng.`);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FDFBF7] text-stone-900 font-sans antialiased">
      <Navbar
        user={user}
        onLogout={logout}
        cartItemCount={itemCount}
        onCartClick={() => setIsCartOpen(true)}
        onAccountClick={handleAccountClick}
      />
      <MenuPage
        onAddToCart={addItem}
        onQuickAdd={handleQuickAdd}
        onNotice={handleNotice}
      />
      <Footer />
      {isCartOpen && <CartPanel onClose={() => setIsCartOpen(false)} />}
      {isAuthModalOpen && (
        <AuthModal
          isOpen={isAuthModalOpen}
          onClose={() => setIsAuthModalOpen(false)}
          onSuccess={() => {
            setNotice('Đăng nhập thành công!');
          }}
        />
      )}
      {isAccountOpen && user && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <button
            type="button"
            aria-label="Đóng tài khoản"
            className="absolute inset-0 bg-black/50"
            onClick={() => setIsAccountOpen(false)}
          />
          <aside className="relative z-10 h-full w-full max-w-md overflow-y-auto bg-[#FDFBF7] p-5 shadow-2xl brew-slide-in">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-black text-[#382218]">Tài khoản</h2>
              <button
                type="button"
                onClick={() => setIsAccountOpen(false)}
                className="rounded-full p-2 text-stone-500 hover:bg-stone-100"
                aria-label="Đóng"
              >
                ✕
              </button>
            </div>
            <div className="mt-5 rounded-3xl bg-[#382218] p-6 text-white">
              <p className="text-xs font-bold uppercase tracking-widest text-amber-300">Gold Member</p>
              <p className="mt-2 text-2xl font-black">{user.email.split('@')[0]}</p>
              <p className="mt-1 text-sm text-stone-300">{user.email}</p>
              <div className="mt-5 flex items-end justify-between border-t border-white/10 pt-5">
                <div>
                  <p className="text-xs text-amber-200">BrewPoints</p>
                  <p className="mt-1 text-3xl font-black">{user.loyaltyPoints} <span className="text-sm">Beans</span></p>
                </div>
              </div>
            </div>
            <div className="mt-5 grid grid-cols-3 gap-3">
              {[
                ['23', 'Đơn hàng'],
                ['31', 'Ly đã uống'],
                ['85k', 'Tiết kiệm'],
              ].map(([value, label]) => (
                <div key={label} className="rounded-2xl border border-stone-200 bg-white p-3 text-center">
                  <p className="text-lg font-black text-[#382218]">{value}</p>
                  <p className="mt-1 text-[11px] font-semibold text-stone-500">{label}</p>
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                logout();
                setIsAccountOpen(false);
                setNotice('Đã đăng xuất thành công.');
              }}
              className="mt-5 w-full rounded-2xl border border-red-200 bg-red-50 py-3 text-sm font-bold text-red-700 hover:bg-red-100"
            >
              Đăng xuất
            </button>
          </aside>
        </div>
      )}
      <ToastNotice message={notice} onClose={() => setNotice(null)} />
    </div>
  );
}
