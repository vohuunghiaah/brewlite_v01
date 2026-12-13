"use client";

import { useEffect, useState } from "react";
import { X, ShoppingBag, Trash2, Tag, ArrowRight } from "lucide-react";
import { formatVND } from "./Header";
import { menuUnit } from "./MenuScreen";
import { originalOptions, type MenuOptions } from "./menu-options";
import { CartItem } from "../app/menu/session-cart";

function getCartItemImage(item: CartItem): string {
  if (item.imageUrl && item.imageUrl.startsWith("http")) return item.imageUrl;
  const name = item.productName.toLowerCase();
  if (/croissant|bánh|pastry|cake|cookie/.test(name)) return "/products/bakery-001.jpg";
  if (/trà|tea|đào|cam/.test(name)) return "/products/tea-001.jpg";
  if (/cacao|chocolate/.test(name)) return "https://images.unsplash.com/photo-1517701604599-bb29b565090c?auto=format&fit=crop&w=800&q=80";
  if (/nước|water/.test(name)) return "https://images.unsplash.com/photo-1548839140-29a749e1cf4d?auto=format&fit=crop&w=800&q=80";
  return "/products/coffee-001.jpg";
}

export type PromotionQuote = { code?: string; points?: number; cartRevision: number; subtotalCents: number; discountCents: number; netCents: number };

interface CartDrawerProps {
  options?: MenuOptions;
  onQuotePromotion?: (value: string, mode:"code"|"points") => Promise<PromotionQuote>;
  onEditItem?:(item:CartItem,size:CartItem["size"],toppings:string[],note:string)=>Promise<boolean>;
  cartNotice?:string;
  loadingCart?:boolean;
  onRefreshCart?:()=>void;
  onAcceptPrices?:()=>void;
  isOpen: boolean;
  onClose: () => void;
  cartItems: CartItem[];
  products?: { id: number; stock?: number; recipeCapacity?:number; isAvailable?: boolean }[];
  onUpdateQuantity: (key: string, delta: number) => void;
  onRemoveItem: (key: string) => void;
  onClearCart: () => void;
  // Checkout section
  showCheckoutForm: boolean;
  onStartCheckout: () => void;
  customerName: string;
  onCustomerNameChange: (val: string) => void;
  customerPhone: string;
  onCustomerPhoneChange: (val: string) => void;
  onProceedOrder: (promotion?: PromotionQuote) => void;
  isCreatingOrder: boolean;
  pendingOrder: { id: number; status: string; totalAmount?: number; isHistorical?: boolean } | null;
  onOpenPaymentModal: () => void;
  orderError?: string;
  onNewOrder?: () => void;
  onExploreMenu?: () => void;
}

export default function CartDrawer({
  isOpen,
  onClose,
  cartItems,
  products = [],
  onUpdateQuantity,
  onRemoveItem,
  onClearCart,
  showCheckoutForm,
  onStartCheckout,
  customerName,
  onCustomerNameChange,
  customerPhone,
  onCustomerPhoneChange,
  onProceedOrder, onQuotePromotion,
  isCreatingOrder,
  pendingOrder,
  onOpenPaymentModal,
  options = originalOptions,
  cartNotice, loadingCart, onRefreshCart, onAcceptPrices, onEditItem,
  orderError,
  onNewOrder,
  onExploreMenu,
}: CartDrawerProps) {
  const [editing,setEditing] = useState<string|null>(null);
  const [saving,setSaving] = useState(false);
  const [quote,setQuote] = useState<{value: PromotionQuote; cart: string} | null>(null);
  const [quoting,setQuoting] = useState(false);
  const signature = JSON.stringify(cartItems.map(i => [i.key,i.quantity,i.unitPrice]));
  const activeQuote = quote?.cart === signature ? quote.value : null;
  const [mode,setMode] = useState<"code"|"points">("code");
  const [voucherCode, setVoucherCode] = useState("");
  const [voucherMessage, setVoucherMessage] = useState("");

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  const totalQuantity = cartItems.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = cartItems.reduce((sum, item) => sum + item.subtotal, 0);
  const grandTotal = activeQuote ? activeQuote.netCents / 100 : subtotal;
  const payable = pendingOrder?.status === "PENDING" || pendingOrder?.status === "PAYMENT_FAILED";

  const handleApplyVoucher = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!voucherCode.trim() || quoting) return;
    setQuote(null);
    if (!onQuotePromotion) { setVoucherMessage("Đăng nhập để áp dụng mã ưu đãi."); return; }
    setQuoting(true);
    setVoucherMessage("");
    try {
      setQuote({value: await onQuotePromotion(voucherCode.trim(),mode), cart:signature});
    } catch (error) {
      setVoucherMessage(error instanceof Error ? error.message : "Chưa thể kiểm tra mã.");
    } finally { setQuoting(false); }
  };

  return (
    <>
      {/* Backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#3D261D]/40 backdrop-blur-sm animate-fade-in"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      {/* Slide-over Drawer */}
      <aside
        id="cart"
        role="dialog"
        aria-label="Giỏ hàng của bạn"
        aria-modal={isOpen ? "true" : undefined}
        aria-hidden={!isOpen ? "true" : undefined}
        inert={!isOpen ? true : undefined}
        tabIndex={-1}
        className={`cafe-drawer fixed top-0 right-0 bottom-0 z-50 bg-white w-full sm:w-[420px] max-w-full h-full flex-col shadow-2xl overflow-hidden ${
          isOpen ? "flex pointer-events-auto" : "hidden pointer-events-none"
        }`}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-[#EFE8DF] bg-[#FDFCFA]">
          <div className="flex items-center gap-2">
            <ShoppingBag size={20} className="text-[#C28D58]" strokeWidth={2.2} />
            <h2 className="font-extrabold text-[#3D261D] text-lg">
              Giỏ hàng của bạn
              {totalQuantity > 0 && (
                <span className="ml-2 text-[#754426] text-base font-bold">
                  ({totalQuantity})
                </span>
              )}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng giỏ hàng"
            className="drawerCloseBtn w-8 h-8 bg-[#FAF6F0] hover:bg-[#EFE8DF] text-[#3D261D] rounded-full flex items-center justify-center transition-colors"
          >
            <X size={16} />
          </button>
        </div>

        {/* Error message */}
        {orderError && (
          <div role="alert" className="m-4 mb-0 bg-red-50 text-red-600 p-3 text-xs font-semibold rounded-2xl border border-red-200">
            <span>{orderError}</span>
          </div>
        )}

        {/* Pending Order Banner (Section D) */}
        {pendingOrder && payable && (
          <div role="status" className="cafe-held">
            {pendingOrder.status === "PAYMENT_FAILED"
              ? `Đơn #${pendingOrder.id} chưa thanh toán thành công. Bạn có thể thử lại trong thời gian giữ nguyên liệu.`
              : pendingOrder.isHistorical
                ? `Đơn #${pendingOrder.id} đang chờ thanh toán. Số tiền của đơn này độc lập với giỏ hiện tại.`
                : `Đặt hàng thành công! Mã đơn hàng: #${pendingOrder.id}. Trạng thái: Chờ thanh toán. Giỏ hàng được giữ nguyên để tiến hành thanh toán.`}
            {pendingOrder.totalAmount !== undefined && Number.isFinite(pendingOrder.totalAmount) && pendingOrder.totalAmount > 0 &&
              <p className="mt-1 font-bold">Số tiền của đơn: {formatVND(pendingOrder.totalAmount)}</p>}
            {onNewOrder && cartItems.length > 0 && (
              <button
                type="button"
                onClick={onNewOrder}
                className="block mt-1 font-bold text-[#3D261D] underline"
              >
                Tạo đơn hàng mới
              </button>
            )}
          </div>
        )}

        {cartNotice && <div role="status" className="px-5 py-3 text-sm text-amber-900">{cartNotice} {onAcceptPrices && <button type="button" className="mr-2 underline" onClick={onAcceptPrices}>Chấp nhận giá mới</button>} <button type="button" className="underline" onClick={onRefreshCart}>Tải lại giỏ</button></div>}
        {/* Drawer Body */}
        {loadingCart && cartItems.length===0 ? <p role="status" className="p-5">Đang tải giỏ hàng…</p> : cartItems.length === 0 ? (
          /* Empty state */
          <div className="drawerEmptyNotice flex-1 flex flex-col items-center justify-center p-6 text-center">
            <div className="w-20 h-20 bg-[#FAF6F0] rounded-full flex items-center justify-center mb-4 text-[#C28D58]">
              <ShoppingBag size={36} strokeWidth={1.5} />
            </div>
            <h3 className="font-extrabold text-[#3D261D] text-lg mb-1">
              Giỏ hàng đang trống
            </h3>
            <p className="text-[#6B4235] text-xs leading-relaxed max-w-xs mb-6">
              Giỏ hàng đang trống. Hãy chọn đồ uống nhé!
            </p>
            <button
              type="button"
              onClick={() => {
                onClose();
                onExploreMenu?.();
              }}
              className="bg-[#3D261D] hover:bg-[#C28D58] text-white px-5 py-2.5 rounded-2xl font-bold text-xs transition-colors shadow"
            >
              Khám phá menu ngay
            </button>
          </div>
        ) : (
          /* Cart Items List */
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3.5">
            {cartItems.map((item) => {
              const sizeBadge = item.size === "SMALL" ? "Size S" : item.size === "MEDIUM" ? "Size M" : "Size L";
              const productInfo = products.find((p) => p.id === item.productId);
              const totalProductInCart = cartItems
                .filter((ci) => ci.productId === item.productId)
                .reduce((s, ci) => s + ci.quantity, 0);
              const isMaxStock =
                productInfo?.recipeCapacity === undefined && productInfo?.stock !== undefined && totalProductInCart >= productInfo.stock;
              return (
                <div
                  key={item.key}
                  className="cafe-cart-line space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-3">
                    {/* Item Thumbnail Image */}
                    <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl overflow-hidden bg-[#EFE8DF] shrink-0 border border-[#EFE8DF]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={getCartItemImage(item)}
                        alt={item.productName}
                        className="w-full h-full object-cover"
                      />
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-extrabold text-[#3D261D] text-sm leading-tight">
                          {item.productName}
                        </span>
                        <span className="text-xs font-bold text-[#6B4235] bg-[#EFE8DF] px-2 py-0.5 rounded-full">
                          {sizeBadge}
                        </span>
                      </div>

                      {item.toppings?.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-1">
                          {item.toppings.map((top) => (
                            <span
                              key={top}
                              className="text-[11px] font-semibold text-[#6B4235] bg-white px-2 py-0.5 rounded-md border border-[#EFE8DF]"
                            >
                              +{top}
                            </span>
                          ))}
                        </div>
                      )}

                      {item.note && (
                        <p className="text-[11px] text-[#6B4235] mt-1 leading-relaxed">
                          Ghi chú: {item.note}
                        </p>
                      )}

                      <p className="text-xs text-[#6B4235] mt-1">
                        {formatVND(item.unitPrice)} / {menuUnit(item.productName)}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => onRemoveItem(item.key)}
                      aria-label={`Xóa ${item.productName} khỏi giỏ`}
                      title="Xóa món"
                      className="text-stone-600 hover:text-red-800 p-1.5 transition-colors"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>

                  {onEditItem && (editing===item.key ? <form className="space-y-2 rounded-lg border border-[#EFE8DF] bg-white p-3" onSubmit={async event=>{
                    event.preventDefault();
                    const inputs=new FormData(event.currentTarget);
                    setSaving(true);
                    try {
                      if (await onEditItem(item,inputs.get("size") as CartItem["size"],inputs.getAll("topping").map(String),String(inputs.get("note") ?? ""))) setEditing(null);
                    } finally { setSaving(false); }
                  }}>
                    <fieldset disabled={saving} className="space-y-2">
                      <label className="block text-sm">Size <select name="size" defaultValue={item.size}>
                        {options.sizes.map(size=><option key={size.id} value={size.id}>{size.name}</option>)}
                      </select></label>
                      <fieldset className="flex flex-wrap gap-3 text-xs"><legend>Topping</legend>{options.toppings.map(t=>
                        <label key={t.id}><input type="checkbox" name="topping" value={t.name} defaultChecked={item.toppings.includes(t.name)}/> {t.name}</label>)}</fieldset>
                      <label className="block text-sm">Ghi chú món<input name="note" maxLength={255} defaultValue={item.note}
                        className="block w-full rounded border border-stone-300 px-2 py-1"/></label>
                      <button className="mr-4 font-bold" type="submit">Lưu thay đổi</button>
                      <button type="button" onClick={()=>setEditing(null)}>Quay lại</button>
                    </fieldset>
                  </form> : <button className="text-xs font-semibold underline" type="button" onClick={()=>setEditing(item.key)}>Sửa món</button>)}
                  {/* Quantity and Price */}
                  <div className="flex items-center justify-between pt-1 border-t border-[#EFE8DF]/60">
                    {/* Stepper */}
                    <div className="flex items-center gap-1 bg-white border border-[#EFE8DF] rounded-xl px-1.5 py-0.5">
                      <button
                        type="button"
                        onClick={() => onUpdateQuantity(item.key, -1)}
                        aria-label={`Giảm số lượng ${item.productName}`}
                        className="w-6 h-6 rounded-lg bg-[#FAF6F0] flex items-center justify-center text-[#3D261D] hover:bg-[#3D261D] hover:text-white transition-colors text-xs font-bold leading-none select-none"
                      >
                        -
                      </button>
                      <span className="text-xs font-black text-[#3D261D] w-6 text-center">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        disabled={isMaxStock}
                        onClick={() => onUpdateQuantity(item.key, 1)}
                        aria-label={`Tăng số lượng ${item.productName}`}
                        title={isMaxStock ? "Đã đạt giới hạn tồn kho" : "Tăng số lượng"}
                        className={`w-6 h-6 rounded-lg bg-[#3D261D] flex items-center justify-center text-white hover:bg-[#C28D58] transition-colors text-xs font-bold leading-none select-none ${
                          isMaxStock ? "opacity-40 cursor-not-allowed hover:bg-[#3D261D]" : ""
                        }`}
                      >
                        +
                      </button>
                    </div>

                    <span className="text-sm font-black text-[#824419]">
                      {formatVND(item.subtotal)}
                    </span>
                  </div>
                </div>
              );
            })}

            {/* Clear Cart Button */}
            <div className="pt-2 flex justify-between items-center text-xs">
              <button
                type="button"
                onClick={onClearCart}
                className="text-xs font-bold text-[#6B4235] hover:text-[#EF4444] transition-colors"
              >
                Xóa giỏ hàng
              </button>
            </div>

            {/* Voucher Code Form */}
            <form
              onSubmit={handleApplyVoucher} hidden={!!pendingOrder}
              className="bg-[#FAF6F0] border border-[#EFE8DF] rounded-2xl p-3 mt-4"
            >
              {onQuotePromotion && <label className="mb-2 flex items-center gap-2 text-sm">Ưu đãi thanh toán
                <select value={mode} disabled={quoting} onChange={e=>{setMode(e.target.value as "code"|"points");setQuote(null);setVoucherCode("");setVoucherMessage("");}}>
                  <option value="code">Mã ưu đãi</option><option value="points">Đổi BrewPoints</option>
                </select></label>}
              <div className="flex items-center gap-2">
                <Tag size={16} className="text-[#C28D58] shrink-0" />
                <input
                  type={mode==="code"?"text":"number"} min={1} max={1000000} step={1}
                  aria-label={mode==="code"?"Mã ưu đãi":"Số điểm muốn đổi"} placeholder={mode==="code"?"Mã ưu đãi":"Số điểm muốn đổi"} maxLength={32} disabled={quoting}
                  value={voucherCode}
                  onChange={(e) => { setVoucherCode(e.target.value); setQuote(null); setVoucherMessage(""); }}
                  className="bg-transparent flex-1 text-xs text-[#3D261D] focus:outline-none placeholder:text-[#6B4235]/50 px-1"
                />
                <button
                  type="submit"
                  className="bg-[#3D261D] hover:bg-[#C28D58] text-white px-3 py-1.5 rounded-xl text-xs font-bold transition-colors"
                >
                  {quoting ? "Đang kiểm tra…" : "Áp dụng"}
                </button>
              </div>
              {activeQuote && <p role="status">Đã áp dụng {activeQuote.code ?? (activeQuote.points+" điểm")}. Giảm {formatVND(activeQuote.discountCents / 100)}.</p>}
              {quote && !activeQuote && <p role="status">Giỏ hàng đã đổi. Áp dụng lại mã hoặc xóa mã trước khi đặt.</p>}
              {voucherMessage && (
                <p
                  className="text-[10px] font-bold mt-1.5 ml-2 text-[#EF4444]"
                >
                  {voucherMessage}
                </p>
              )}
            </form>

            {/* Order Placement Form (Customer Name & Phone) */}
            {showCheckoutForm && !pendingOrder && (
              <div className="bg-[#FAF6F0] border border-[#EFE8DF] rounded-2xl p-4 space-y-3 animate-fade-in-up mt-3">
                <h4 className="font-extrabold text-[#3D261D] text-xs uppercase tracking-wider">
                  Thông tin người nhận đồ uống
                </h4>
                <div>
                  <label
                    htmlFor="customerName"
                    className="text-xs font-bold text-[#3D261D] block mb-1"
                  >
                    Tên khách hàng *
                  </label>
                  <input
                    id="customerName"
                    type="text"
                    value={customerName}
                    onChange={(e) => onCustomerNameChange(e.target.value)}
                    placeholder="Ví dụ: Nguyễn Văn A"
                    className="w-full bg-white border border-[#EFE8DF] focus:border-[#C28D58] rounded-xl px-3 py-2 text-xs text-[#3D261D] focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="customerPhone"
                    className="text-xs font-bold text-[#3D261D] block mb-1"
                  >
                    Số điện thoại *
                  </label>
                  <input
                    id="customerPhone"
                    type="tel"
                    value={customerPhone}
                    onChange={(e) => onCustomerPhoneChange(e.target.value)}
                    placeholder="Ví dụ: 0912345678"
                    className="w-full bg-white border border-[#EFE8DF] focus:border-[#C28D58] rounded-xl px-3 py-2 text-xs text-[#3D261D] focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  disabled={isCreatingOrder || quoting || (!!voucherCode.trim() && !activeQuote)}
                  onClick={() => onProceedOrder(activeQuote ?? undefined)}
                  className="w-full bg-[#6B4235] hover:bg-[#3D261D] text-white py-2.5 rounded-xl text-xs font-bold transition-colors shadow flex items-center justify-center gap-1.5"
                >
                  <span>Xác nhận đặt hàng</span>
                  <ArrowRight size={14} />
                </button>
              </div>
            )}
          </div>
        )}

        {/* Footer Summary & Checkout button */}
        {(cartItems.length > 0 || payable) && (
          <div className="cafe-summary space-y-2">
            {cartItems.length > 0 && <div className="space-y-1.5 text-xs">
              <div className="flex justify-between text-[#6B4235]">
                <span>Tạm tính</span>
                <span className="font-bold text-[#3D261D]">{formatVND(subtotal)}</span>
              </div>
              <div className="flex justify-between text-sm sm:text-base font-extrabold text-[#3D261D] pt-1 border-t border-[#EFE8DF]">
                <span>Tổng cộng ({totalQuantity} món):</span>
                <span className="text-[#824419] font-black">{formatVND(grandTotal)}</span>
              </div>
            </div>}

            {/* Action buttons */}
            {pendingOrder && payable && (
              <button
                type="button"
                onClick={onOpenPaymentModal}
                className="cafe-pay"
              >
                <span>Tiếp tục thanh toán đơn #{pendingOrder.id}</span>
                <ArrowRight size={16} />
              </button>
            )}

            {!showCheckoutForm && cartItems.length > 0 && (
              <button
                type="button"
                onClick={onStartCheckout}
                className="cafe-checkout"
              >
                <span>Tiếp tục đặt hàng</span>
                <ArrowRight size={16} />
              </button>
            )}
          </div>
        )}
      </aside>
    </>
  );
}
