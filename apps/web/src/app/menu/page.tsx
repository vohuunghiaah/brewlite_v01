"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import type { FormEvent } from "react";
import { checkoutIntent, forgetCheckout, rememberedCheckoutKey } from "./checkout-intent.mjs";
import { beginPayment, clearPaymentAttempts, finishPayment, rememberedAttempt } from "./payment-attempt";
import { fetchProducts } from "./products.mjs";
import {
  createAuthController,
  createMenuModalController,
  getCategory,
  buildCartItemKey,
  combineItemNote,
} from "./menu-controller.mjs";
import { useSessionCart, type CartItem } from "./session-cart";

// API URL
import { API_URL } from "../api-url";

// Modular UI Components
import Header, { NavView } from "../../components/Header";
import HomeScreen from "../../components/HomeScreen";
import MenuScreen, { Product } from "../../components/MenuScreen";
import { configuredPrice, useMenuOptions } from "../../components/menu-options";
import ProductModal, { CustomizationOption } from "../../components/ProductModal";
import CartDrawer, { type PromotionQuote } from "../../components/CartDrawer";
import AuthModal from "../../components/AuthModal";
import CheckoutScreen from "../../components/CheckoutScreen";
import OrderConfirmation from "../../components/OrderConfirmation";
import CustomerProfile from "../../components/CustomerProfile";
import OrderExpiryNotices from "../../components/OrderExpiryNotices";
import OrderHistory, { OrderHistoryItem } from "../../components/OrderHistory";
import InventoryPanel from "../../components/InventoryPanel";
import AccountScreen from "../../components/AccountScreen";
import { ToastContainer, ToastItem } from "../../components/Toast";

interface OrderResponse {
  totalAmount?: string | number;
  expiresAt?: string | null;
  id?: number;
  customerName?: string;
  status?: string;
  message?: string;
}

function displayDeadline(expiresAt?: string | null, serverTime?: string) {
  if (!expiresAt || !serverTime) return undefined;
  return performance.now() + Date.parse(expiresAt) - Date.parse(serverTime);
}

interface PendingOrderState {
  paymentMode?: "sandbox" | "disabled";
  displayDeadline?: number;
  expiresAt?: string | null;
  id: number;
  status: string;
  totalAmount?: number;
  items?: CartItem[];
  isHistorical?: boolean;
}

function maySubmitPayment(order: PendingOrderState) {
  if (order.paymentMode === "disabled") return false;
  if (order.displayDeadline !== undefined) return order.displayDeadline > performance.now();
  return !order.expiresAt || Date.parse(order.expiresAt) > Date.now();
}

interface ModalState {
  selectedProduct: Product | null;
  loadingDetail: boolean;
  detailError: string;
  isOpen: boolean;
}

const initialModalState: ModalState = {
  selectedProduct: null,
  loadingDetail: false,
  detailError: "",
  isOpen: false,
};
const getServerModalSnapshot = () => initialModalState;

interface AuthUser {
  role?: "CUSTOMER" | "STAFF" | "ADMIN";
  id: number;
  email: string;
}
interface AuthSession {
  token: string | null;
  user: AuthUser | null;
}

interface BuzzerTicketData {
  pickupCode?: string | null;
  orderId: number;
  orderCode: string;
  status: string;
  pickupMethod: string;
  tableNumber?: string;
  totalAmount: number;
  items: CartItem[];
}

type CartSelection = Pick<CartItem, "productId" | "size" | "toppings" | "quantity">;

async function quotePortions(productId:number, size:CustomizationOption["size"], toppings:string[], items:CartSelection[], signal?:AbortSignal) {
  const cart = items.map(({productId,size,toppings,quantity}) => ({productId,size,toppings,quantity}));
  const response = await fetch(`${API_URL}/products/availability`, {
    method:"POST", signal, headers:{"Content-Type":"application/json"},
    body:JSON.stringify({selection:{productId,size,toppings,quantity:1},cart}),
  });
  if (!response.ok) throw new Error("Chưa kiểm tra được nguyên liệu.");
  const {capacity} = await response.json();
  if (!Number.isSafeInteger(capacity) || capacity < 0) throw new Error("Số lượng khả dụng chưa xác định.");
  return capacity as number;
}

function ticketItemsFromOrder(order:OrderHistoryItem):CartItem[] {
  return Array.isArray(order.items)
        ? order.items.map((i) => ({
            key: `hist-pay-${order.id}-${i.id}`,
            productId: i.productId,
            productName: i.productName || `Món #${i.productId}`,
            basePrice: Number(i.unitPrice) || 0,
            size: i.size || "SMALL",
            toppings: Array.isArray(i.toppings) ? i.toppings : [],
            note: i.note || "",
            unitPrice: Number(i.unitPrice) || 0,
            quantity: Number(i.quantity) || 1,
            subtotal: Number(i.subtotal) || (Number(i.unitPrice) || 0) * (Number(i.quantity) || 1),
          }))
        : [];
}

type ResetReason = "logout" | "expired" | "external";

// Changing identity must invalidate the entire ordering view, including child
// dialog state, contact inputs, offers, pending orders and in-flight responses.
export default function MenuPage() {
  const [view, setView] = useState({ generation: 0, expired: false });
  const reset = useCallback((reason: ResetReason) => {
    setView(old => ({ generation: old.generation + 1, expired: reason === "expired" }));
  }, []);
  return <MenuSession key={view.generation} expired={view.expired} reset={reset} />;
}

function MenuSession({ expired, reset }: { expired: boolean; reset: (reason: ResetReason) => void }) {
  const pathname = usePathname();
  const initialView: NavView = pathname === "/" ? "home" : "menu";

  // ================= 1. TOÀN BỘ STATE HOOKS ĐƯỢC KHỞI TẠO TẬP TRUNG TẠI ĐẦU COMPONENT =================
  // Products state
  const [products, setProducts] = useState<Product[]>([]);
  const {options,failed:optionsFailed} = useMenuOptions(products.some(p=>p.categoryId!==undefined),products);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("Tất cả");

  // Cart state
  const authController = useMemo(() => createAuthController(), []);
  const authState = useSyncExternalStore<AuthSession>(
    authController.subscribe,
    authController.getState,
    authController.getServerSnapshot
  );
  const { token: authToken, user } = authState;

  const cart = useSessionCart(authToken,user?.id);
  const {items:cartItems,update:setCartItems,canEdit,signOut:signOutCart} = cart;
  const [isCartOpen, setIsCartOpen] = useState(false);

  // Map of total cart quantity by productId across all variations
  const cartCountsByProductId = useMemo(() => {
    const map: Record<number, number> = {};
    for (const item of cartItems) {
      map[item.productId] = (map[item.productId] || 0) + item.quantity;
    }
    return map;
  }, [cartItems]);

  // Navigation view state
  const [activeNav, setActiveNav] = useState<NavView>(initialView);

  // Toasts
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  // Auth Modal state
  const [isAuthOpen, setIsAuthOpen] = useState(expired);
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState(expired ? "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại." : "");
  const [resumeCheckoutAfterAuth, setResumeCheckoutAfterAuth] = useState(false);

  // Checkout and Order Placement state
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [showCheckoutForm, setShowCheckoutForm] = useState(false);
  const placingOrder = useRef(false);
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [orderError, setOrderError] = useState("");
  const [pendingOrder, setPendingOrder] = useState<PendingOrderState | null>(null);

  // Cashless Payment state
  const [isPaymentOpen, setIsPaymentOpen] = useState(false);
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<"MOMO" | "VIETQR" | "CARD">("VIETQR");
  const [pickupMethod, setPickupMethod] = useState<"AT_COUNTER" | "AT_TABLE">("AT_COUNTER");
  const [tableNumber, setTableNumber] = useState("");
  const [testMode, setTestMode] = useState<"SUCCESS" | "FAILED" | "PENDING">("SUCCESS");
  // Production safety: Mock payment controls are strictly hidden in production UI
  const showPaymentTestControls = useMemo(() => {
    if (typeof window === "undefined") return false;
    return (
      process.env.NODE_ENV === "test" ||
      (process.env.NODE_ENV !== "production" &&
        (process.env.NEXT_PUBLIC_ENABLE_TEST_PAYMENT_CONTROLS === "true" ||
          window.location.search.includes("test_payment_controls=true")))
    );
  }, []);
  const [paying, setPaying] = useState(false);
  const [paymentError, setPaymentError] = useState("");
  const paymentInFlight = useRef(false);
  const payingFromHistory = useRef(0);

  // Buzzer Ticket Confirmation state
  const [buzzerTicket, setBuzzerTicket] = useState<BuzzerTicketData | null>(null);
  const [isBuzzerOpen, setIsBuzzerOpen] = useState(false);

  // Order History state
  const [orders, setOrders] = useState<OrderHistoryItem[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [ordersError, setOrdersError] = useState("");
  const [reorderNotice, setReorderNotice] = useState("");

  const alive = useRef(true);
  const isCurrent = useCallback(() => alive.current && authController.getState().token === authToken,
    [authController, authToken]);
  const endSession = useCallback((reason: ResetReason) => {
    if (!isCurrent()) return;
    alive.current = false;
    signOutCart();
    if (user) {
      forgetCheckout(user.id);
      clearPaymentAttempts(user.id);
    }
    // Another tab may have just signed in. Never remove its new credentials.
    if (reason !== "external") authController.clearSession();
    reset(reason);
  }, [authController, signOutCart, isCurrent, reset, user]);

  useEffect(() => {
    alive.current = true;
    function changed(event: StorageEvent) {
      if (event.storageArea && event.storageArea !== window.localStorage) return;
      if (event.key === null || event.key === "brewlite_access_token" || event.key === "brewlite_user") {
        endSession("external");
      }
    }
    window.addEventListener("storage", changed);
    return () => {
      alive.current = false;
      window.removeEventListener("storage", changed);
    };
  }, [endSession]);

  // External store controllers
  useEffect(()=>{
    const key=user && rememberedCheckoutKey(user.id);
    if (!authToken || !key) return;
    const controller=new AbortController();
    fetch(`${API_URL}/orders/checkouts/${key}`,{headers:{Authorization:"Bearer "+authToken},signal:controller.signal,cache:"no-store"})
      .then(async response=>{
        if (controller.signal.aborted) return;
        if (response.status === 401) { endSession("expired"); return; }
        if (!response.ok) return;
        const order=await response.json();
        if (controller.signal.aborted || rememberedCheckoutKey(user.id)!==key) return;
        if (order.payable) {
          const previous = rememberedAttempt(user.id, order.id);
          if (previous) setSelectedPaymentMethod(previous.method);
          setPendingOrder({id:order.id,status:order.status,paymentMode:order.paymentMode,expiresAt:order.expiresAt,displayDeadline:displayDeadline(order.expiresAt,order.serverTime),totalAmount:Number(order.totalAmount),items:ticketItemsFromOrder(order),isHistorical:true});
        } else {
          if (Number.isSafeInteger(order.id)) finishPayment(user.id, order.id);
          forgetCheckout(user.id);
        }
      }).catch(()=>{ /* A subsequent submission with the same key recovers an uncertain response. */ });
    return ()=>controller.abort();
  },[authToken,user,endSession]);

  const handleExpiredOrders = useCallback((ids: number[]) => {
    setOrders(current => current.some(order => ids.includes(order.id) && order.status !== "EXPIRED")
      ? current.map(order => ids.includes(order.id) ? { ...order, status: "EXPIRED" } : order)
      : current);
    if (user) for (const id of ids) finishPayment(user.id, id);
    if (pendingOrder && ids.includes(pendingOrder.id)) {
      if (user) forgetCheckout(user.id);
      setPendingOrder(null);
      setIsPaymentOpen(false);
      setPaymentError("");
    }
  }, [pendingOrder, user]);

  const modalController = useMemo(
    () => createMenuModalController({ apiUrl: API_URL }),
    []
  );
  const modalState = useSyncExternalStore(
    modalController.subscribe,
    modalController.getState,
    getServerModalSnapshot
  ) as ModalState;
  const { selectedProduct, loadingDetail, detailError, isOpen: isProductModalOpen } = modalState;

  // ================= 2. TOAST HELPERS =================
  const showToast = useCallback((message: string, type: ToastItem["type"] = "success") => {
    const id = Math.random().toString(36).slice(2);
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // ================= 3. NAVIGATION & HASH ROUTING =================
  function navigate(view: NavView) {
    const hash =
      view === "home"
        ? "#top"
        : view === "menu"
        ? "#menu"
        : view === "orders"
        ? "#orders"
        : "#account";
    if (window.location.hash !== hash) window.history.pushState(null, "", hash);
    setActiveNav(view);
    if (view === "home" || view === "menu") {
      if (typeof window !== "undefined") {
        window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
      }
    }
    if (view === "orders") {
      setIsCartOpen(false);
    }
  }

  const openAuthModal = useCallback((mode: "login" | "register" = "login", resumeCheckout = false) => {
    setAuthMode(mode);
    setAuthError("");
    setResumeCheckoutAfterAuth(resumeCheckout);
    setIsAuthOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => {
    setIsAuthOpen(false);
    setAuthError("");
    setResumeCheckoutAfterAuth(false);
  }, []);

  // ================= 4. THÊM MÓN & QUẢN LÝ GIỎ HÀNG =================
  const getAvailability = useCallback((productId:number, size:CustomizationOption["size"], toppings:string[], signal?:AbortSignal) =>
    quotePortions(productId, size, toppings, cartItems, signal), [cartItems]);

  const addItemToCart = useCallback(
    (
      product: Product,
      size: "SMALL" | "MEDIUM" | "LARGE" = "SMALL",
      toppings: string[] = [],
      note: string = "",
      quantity: number = 1
    ): boolean => {
      if (!canEdit()) {
        showToast("Giỏ chưa đồng bộ. Vui lòng mở giỏ để kiểm tra.", "warning");
        return false;
      }
      const stock = product.stock;
      const isStockKnown =
        typeof stock === "number" &&
        !isNaN(stock) &&
        stock >= 0;

      if (!isStockKnown || typeof stock !== "number") {
        showToast(`Thông tin tồn kho của ${product.name} chưa xác định. Vui lòng thử lại sau.`, "warning");
        return false;
      }

      if (!product.isAvailable || stock <= 0 || quantity <= 0) {
        showToast(`${product.name} hiện đã hết hàng.`, "warning");
        return false;
      }

      // Check available stock across all existing items in cart for this product
      const currentInCart = cartItems
        .filter((item) => item.productId === product.id)
        .reduce((sum, item) => sum + item.quantity, 0);

      if (product.recipeCapacity === undefined && currentInCart + quantity > stock) {
        showToast(
          `Không thể thêm ${quantity} ly. Số lượng trong giỏ (${currentInCart} ly) sẽ vượt quá tồn kho (${stock} ly).`,
          "warning"
        );
        return false;
      }

      setPendingOrder(null);
      const sortedToppings = [...toppings].sort();
      const key = buildCartItemKey(product.id, size, sortedToppings, note);
      const unitPrice = configuredPrice(Number(product.price),size,sortedToppings,options);
      if (unitPrice===null || toppings.length>5) {showToast("Vui lòng chọn size đang bán và tối đa 5 topping.","warning");return false;}

      setCartItems((prev) => {
        const existingIndex = prev.findIndex((item) => item.key === key);
        if (existingIndex > -1) {
          const updated = [...prev];
          const newQty = updated[existingIndex].quantity + quantity;
          updated[existingIndex] = {
            ...updated[existingIndex],
            quantity: newQty,
            unitPrice,
            subtotal: unitPrice * newQty,
          };
          return updated;
        } else {
          const newItem: CartItem = {
            key,
            productId: product.id,
            productName: product.name,
            imageUrl: product.imageUrl || null,
            basePrice: Number(product.price),
            size,
            toppings: sortedToppings,
            note: note.trim(),
            unitPrice,
            quantity,
            subtotal: unitPrice * quantity,
          };
          return [...prev, newItem];
        }
      });

      setOrderError("");
      return true;
    },
    [cartItems, canEdit, setCartItems, showToast, options]
  );

  const handleOpenProductModal = useCallback(
    (product: Product) => {
      void modalController.openProductDetail(product);
    },
    [modalController]
  );

  const handleCloseProductModal = useCallback(() => {
    modalController.closeProductDetail();
  }, [modalController]);

  const handleAddToCartFromModal = useCallback(
    (customization: CustomizationOption) => {
      if (!selectedProduct) return;
      const currentProduct = products.find((p) => p.id === selectedProduct.id) || selectedProduct;
      const combinedNote = combineItemNote(customization.ice, customization.sugar, customization.note);
      const added = addItemToCart(
        currentProduct,
        customization.size,
        customization.toppings,
        combinedNote,
        customization.quantity
      );
      if (added) {
        modalController.closeProductDetail();
        showToast(`Đã thêm ${currentProduct.name} vào giỏ hàng! ☕`, "success");
      }
    },
    [selectedProduct, products, addItemToCart, modalController, showToast]
  );

  const handleQuickAdd = useCallback(
    async (product: Product) => {
      const first = options.sizes[0];
      if (!first) {showToast("Chưa có size đang bán.","warning");return;}
      if (product.recipeCapacity !== undefined) {
        try {
          if (await getAvailability(product.id, first.id, []) < 1) {
            showToast("Không còn đủ nguyên liệu cho size "+first.label+" trong giỏ này.", "warning");
            return;
          }
        } catch {
          showToast("Chưa kiểm tra được nguyên liệu. Vui lòng thử lại.", "warning");
          return;
        }
      }
      const added = addItemToCart(product, first.id, [], "", 1);
      if (added) {
        showToast(`Đã thêm ${product.name} vào giỏ hàng ☕`, "success");
      }
    },
    [addItemToCart, getAvailability, showToast, options]
  );

  const updateCartItemQuantity = useCallback(
    async (key: string, delta: number) => {
      setPendingOrder(null);
      if (delta > 0) {
        const targetItem = cartItems.find((item) => item.key === key);
        if (targetItem) {
          const targetProduct = products.find((p) => p.id === targetItem.productId);
          if (targetProduct) {
            const stock = targetProduct.stock;
            const isStockKnown =
              typeof stock === "number" &&
              !isNaN(stock) &&
              stock >= 0;

            if (!isStockKnown || typeof stock !== "number") {
              showToast(`Tồn kho của ${targetItem.productName} chưa xác định.`, "warning");
              return;
            }

            const currentTotal = cartItems
              .filter((item) => item.productId === targetItem.productId)
              .reduce((sum, item) => sum + item.quantity, 0);
            if (targetProduct.recipeCapacity !== undefined) {
              try {
                if (await getAvailability(targetItem.productId, targetItem.size, targetItem.toppings) < delta) {
                  showToast("Không đủ nguyên liệu để tăng số lượng.", "warning");
                  return;
                }
              } catch {
                showToast("Chưa kiểm tra được nguyên liệu. Vui lòng thử lại.", "warning");
                return;
              }
            } else if (currentTotal + delta > stock) {
              showToast(
                `Không thể tăng thêm. Tồn kho của ${targetItem.productName} chỉ còn ${stock} ly.`,
                "warning"
              );
              return;
            }
          }
        }
      }

      setCartItems((prev) => {
        const next: CartItem[] = [];
        for (const item of prev) {
          if (item.key === key) {
            const newQty = item.quantity + delta;
            if (newQty > 0) {
              next.push({
                ...item,
                quantity: newQty,
                subtotal: item.unitPrice * newQty,
              });
            }
          } else {
            next.push(item);
          }
        }
        return next;
      });
      setOrderError("");
    },
    [cartItems, products, getAvailability, setCartItems, showToast]
  );

  const removeCartItem = useCallback(
    (key: string) => {
      setPendingOrder(null);
      setCartItems((prev) => prev.filter((item) => item.key !== key));
      setOrderError("");
      showToast("Đã xóa món khỏi giỏ hàng", "info");
    },
    [setCartItems, showToast]
  );

  const clearCart = useCallback(() => {
    setPendingOrder(null);
    setCartItems([]);
    setOrderError("");
  }, [setCartItems]);

  const totalCartQuantity = cartItems.reduce((sum, item) => sum + item.quantity, 0);
  const totalCartPrice = cartItems.reduce((sum, item) => sum + item.subtotal, 0);

  const handleClearCart = () => {
    clearCart();
    setOrderError("");
  };

  const handleStartCheckout = () => {
    if (pendingOrder) {
      setOrderError(
        `Đơn hàng #${pendingOrder.id} đã được tạo và đang chờ thanh toán. Vui lòng thanh toán đơn hiện tại hoặc nhấn "Tạo đơn hàng mới" để đặt đơn khác.`
      );
      return;
    }
    setOrderError("");

    if (!user || !authToken) {
      setResumeCheckoutAfterAuth(true);
      setIsAuthOpen(true);
      setAuthError("");
      return;
    }
    setShowCheckoutForm(true);
  };

  // ================= 5. TẠO ĐƠN HÀNG (UC-04: PENDING ORDER) =================
  async function handlePlaceOrder(promotion?: PromotionQuote) {
    if (placingOrder.current || submittingOrder) return;
    setOrderError("");

    if (pendingOrder) {
      setOrderError(
        `Đơn hàng #${pendingOrder.id} đã được tạo và đang chờ thanh toán. Vui lòng thanh toán đơn hiện tại hoặc nhấn "Tạo đơn hàng mới" để đặt đơn khác.`
      );
      return;
    }

    if (!customerName.trim()) {
      setOrderError("Vui lòng nhập tên khách hàng.");
      return;
    }

    if (!customerPhone.trim()) {
      setOrderError("Vui lòng nhập số điện thoại.");
      return;
    }

    if (cartItems.length === 0) {
      setOrderError("Giỏ hàng đang trống.");
      return;
    }

    const unavailableProduct = products.find(
      (p) => !p.isAvailable && cartItems.some((item) => item.productId === p.id)
    );
    if (unavailableProduct) {
      setOrderError(`${unavailableProduct.name} hiện đã hết hàng.`);
      return;
    }

    if (!authToken) {
      setResumeCheckoutAfterAuth(true);
      setIsAuthOpen(true);
      setOrderError("Vui lòng đăng nhập để hoàn tất đặt hàng.");
      return;
    }

    const items = cartItems.map((item) => ({
      productId: item.productId,
      quantity: item.quantity,
      size: item.size,
      toppings: item.toppings,
      note: item.note ? item.note.trim() : undefined,
    }));

    const payload = {
      ...(promotion?.code && {promotion:{code:promotion.code,netCents:promotion.netCents}}),
      ...(promotion?.points && {reward:{points:promotion.points,netCents:promotion.netCents}}),
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim(),
      items,
    };

    try {
      // React state is committed after this event. Guard a second activation immediately.
      placingOrder.current = true;
      setSubmittingOrder(true);
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (authToken) {
        headers["Authorization"] = `Bearer ${authToken}`;
      }

      const cartRevision = await cart.flush();
      if (!isCurrent()) return;
      if (promotion && promotion.cartRevision !== cartRevision) throw new Error("Giỏ hàng đã đổi. Hãy áp dụng lại mã ưu đãi.");
      const intent = await checkoutIntent(user!.id,{...payload,cartRevision});
      if (!isCurrent()) return;
      headers["Idempotency-Key"]=intent.key;
      const response = await fetch(`${API_URL}/orders`, {
        method: "POST",
        headers,
        body: JSON.stringify({...payload,cartRevision,checkoutSessionId:intent.session}),
      });

      const responseText = await response.text();
      if (!isCurrent()) return;
      if (response.status === 401) { endSession("expired"); return; }
      let data: OrderResponse = {};
      try {
        data = responseText ? JSON.parse(responseText) : {};
      } catch {
        data = { message: responseText };
      }

      if (!response.ok) {
        const detail = data?.message || `HTTP Error: ${response.status}`;
        throw new Error(Array.isArray(detail) ? detail.join(", ") : detail);
      }

      let deadline: number | undefined;
      let paymentMode: PendingOrderState["paymentMode"];
      if (data.expiresAt) {
        const state = await fetch(`${API_URL}/orders/checkouts/${intent.key}`, {
          headers: {Authorization: "Bearer "+authToken}, cache: "no-store",
        });
        if (!isCurrent()) return;
        if (state.status === 401) { endSession("expired"); return; }
        if (!state.ok) throw new Error("Chưa xác minh được trạng thái đơn. Hãy thử lại để tiếp tục.");
        const current = await state.json();
        if (!isCurrent()) return;
        deadline = displayDeadline(current.expiresAt,current.serverTime);
        paymentMode = current.paymentMode;
        if (!current.payable) {
          forgetCheckout(user!.id);
          throw new Error("Đơn đã kết thúc thanh toán. Kiểm tra lịch sử đơn trước khi tạo đơn mới.");
        }
      }
      const orderId = data.id;
      const orderStatus = data.status || "PENDING";
      if (orderId !== undefined && Number.isSafeInteger(orderId) && orderId > 0) {
        setToasts([]);
        setPaymentError("");
        setPendingOrder({
          id: orderId,
          status: orderStatus,
          expiresAt: data.expiresAt,
          displayDeadline: deadline,
          paymentMode,
          totalAmount: Number(data.totalAmount ?? totalCartPrice),
          items: [...cartItems],
          isHistorical: false,
        });
        setShowCheckoutForm(false);
      } else {
        throw new Error("Chưa nhận được mã đơn hợp lệ. Kiểm tra lịch sử hoặc thử lại với cùng giỏ.");
      }

      void refreshProducts();
    } catch (err) {
      setOrderError(err instanceof Error ? err.message : "Không thể thực hiện đặt hàng.");
      showToast(err instanceof Error ? err.message : "Lỗi khi tạo đơn hàng", "error");
    } finally {
      placingOrder.current = false;
      setSubmittingOrder(false);
    }
  }

  // ================= 6. XỬ LÝ THANH TOÁN (UC-10: CASHLESS PAYMENT) =================
  async function handleProcessPayment() {
    if (!pendingOrder || paying || paymentInFlight.current || !isCurrent()) return;
    if (!authToken || !user) {
      openAuthModal("login", false);
      return;
    }

    if (pickupMethod === "AT_TABLE" && !tableNumber.trim()) {
      setPaymentError("Vui lòng nhập số bàn hợp lệ khi chọn hình thức Giao tận bàn.");
      return;
    }

    const paymentAmount = pendingOrder.totalAmount;
    if (paymentAmount === undefined || !Number.isFinite(paymentAmount) || paymentAmount <= 0) {
      setPaymentError("Số tiền thanh toán không hợp lệ. Vui lòng kiểm tra lịch sử đơn.");
      return;
    }
    if (!maySubmitPayment(pendingOrder)) {
      setPaymentError("Không thể tiếp tục thanh toán. Vui lòng kiểm tra trạng thái đơn.");
      return;
    }

    setPaymentError("");
    paymentInFlight.current = true;
    setPaying(true);
    const request = new AbortController();
    const timeout = window.setTimeout(() => request.abort(), 20000);
    try {
      const key = beginPayment(user.id, pendingOrder.id, selectedPaymentMethod, paymentAmount);
      const res = await fetch(`${API_URL}/payments`, {
        method: "POST",
        signal: request.signal,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${authToken}`,
          "Idempotency-Key": key,
        },
        body: JSON.stringify({
          orderId: pendingOrder.id,
          amount: paymentAmount,
          method: selectedPaymentMethod,
          idempotencyKey: key,
          mockOutcome: showPaymentTestControls ? testMode : undefined,
          pickupMethod,
          tableNumber: pickupMethod === "AT_TABLE" ? tableNumber.trim() : undefined,
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (!isCurrent()) return;
      if (res.status === 401) { endSession("expired"); return; }
      if ((res.ok || res.status === 409) && data.status === "REFUNDED") {
        const expired = data.order?.status === "EXPIRED";
        setPendingOrder(null);
        setIsPaymentOpen(false);
        forgetCheckout(user.id);
        setOrderError(
          expired ? "Khoản thu đến sau hạn giữ nguyên liệu đã được hoàn. Bạn có thể tạo đơn mới." :
          `Rất tiếc, sản phẩm vừa hết hàng khi bạn đang thanh toán. Giao dịch đã được hoàn tiền tự động (Mã hoàn: ${
            data.refundKey || "Đã bồi hoàn"
          }). Đơn hàng đã hủy an toàn.`
        );
        finishPayment(user.id, pendingOrder.id);
        setIsCartOpen(true);
        void refreshProducts();
        return;
      }

      if (!res.ok) {
        if (res.status === 400) finishPayment(user.id, pendingOrder.id);
        const detail = data?.message || `Lỗi thanh toán: HTTP ${res.status}`;
        throw new Error(Array.isArray(detail) ? detail.join(", ") : detail);
      }

      if (data.status === "PENDING" || data.status === "REFUND_PENDING") {
        setPaymentError(data.message || "Giao dịch đang chờ đối soát.");
        return;
      }

      if (data.status === "FAILED") {
        setPendingOrder((prev) => (prev ? { ...prev, status: "PAYMENT_FAILED" } : null));
        setPaymentError(
          data.message || "Thanh toán thất bại: Số dư tài khoản không đủ hoặc thẻ bị từ chối."
        );
        finishPayment(user.id, pendingOrder.id);
        return;
      }

      // Thanh toán thành công (PAID)
      if (!data.success || data.status !== "SUCCESS") {
        throw new Error("Chưa xác nhận được kết quả. Hãy thử lại với cùng phương thức thanh toán.");
      }
      const paidOrder = data.order || {};
      if (paidOrder.id !== undefined && paidOrder.id !== pendingOrder.id) {
        throw new Error("Phản hồi không đúng đơn. Hãy kiểm tra lịch sử giao dịch.");
      }
      const buzzerCode = paidOrder.orderCode;
      if (!buzzerCode) {
        throw new Error("Không nhận được mã chuông định danh hợp lệ từ máy chủ.");
      }

      // PATCH-B: When pendingOrder.isHistorical === true, use only items from that order.
      // Never fall back to cartItems, including when the historical order has zero or missing items.
      const ticketItems = pendingOrder.isHistorical
        ? (pendingOrder.items ?? [])
        : [...(pendingOrder.items ?? cartItems)];

      setBuzzerTicket({
        orderId: pendingOrder.id,
        orderCode: buzzerCode,
        pickupCode: paidOrder.pickupCode,
        status: paidOrder.status || "PAID",
        pickupMethod,
        tableNumber: pickupMethod === "AT_TABLE" ? tableNumber.trim() : undefined,
        totalAmount: paymentAmount,
        items: ticketItems,
      });

      // Xóa giỏ hàng phiên hiện tại nếu đơn thanh toán là đơn hiện tại, không xóa giỏ hàng nếu là đơn cũ
      if (user) forgetCheckout(user.id);
      cart.refresh();
      setIsCartOpen(false);
      setIsBuzzerOpen(true);
      setIsPaymentOpen(false);
      // Xóa pendingOrder để giỏ hàng không hiển thị banner chờ thanh toán nữa (FIX-09)
      setPendingOrder(null);
      finishPayment(user.id, pendingOrder.id);
      // The ticket is the confirmation; keep its close button unobstructed.

      if (authToken) {
        void fetchOrders();
      }
      void refreshProducts();
    } catch (err: unknown) {
      setPaymentError(
        request.signal.aborted ? "Chưa nhận được kết quả. Kiểm tra lịch sử hoặc thử lại với cùng phương thức."
          : err instanceof Error ? err.message : "Đã xảy ra sự cố trong quá trình thanh toán."
      );
    } finally {
      window.clearTimeout(timeout);
      paymentInFlight.current = false;
      setPaying(false);
    }
  }

  // ================= 7. LỊCH SỬ ĐƠN HÀNG (GET /orders/me) =================
  const historyRequest = useRef(0);
  const fetchOrders = useCallback(async () => {
    const requestId = ++historyRequest.current;
    if (!authToken) {
      setOrders([]);
      return;
    }
    setOrdersLoading(true);
    setOrdersError("");

    try {
      const res = await fetch(`${API_URL}/orders/me`, {
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
      });

      if (requestId !== historyRequest.current || !isCurrent()) return;
      if (res.status === 401) {
        endSession("expired");
        return;
      }

      if (!res.ok) {
        throw new Error(`Lỗi kết nối máy chủ (${res.status})`);
      }

      const data = await res.json();
      if (requestId !== historyRequest.current) return;
      setOrders(Array.isArray(data) ? data : []);
    } catch (err: unknown) {
      if (requestId !== historyRequest.current) return;
      setOrdersError(
        err instanceof Error ? err.message : "Không thể tải lịch sử đơn hàng. Vui lòng thử lại."
      );
    } finally {
      if (requestId === historyRequest.current) setOrdersLoading(false);
    }
  }, [authToken, endSession, isCurrent]);

  useEffect(() => {
    if (authToken && (activeNav === "orders" || activeNav === "account")) {
      void fetchOrders();
    }
  }, [authToken, activeNav, fetchOrders]);

  async function cancelUnpaidOrder(id: number) {
    const response=await fetch(API_URL+"/orders/"+id+"/cancel", {
      method:"POST",headers:{Authorization:"Bearer "+authToken},cache:"no-store",
    });
    const result=await response.json();
    if (!response.ok) throw new Error(result.message || "Chưa hủy được đơn.");
    if (authController.getState().token!==authToken) return;
    if (user) finishPayment(user.id, id);
    if (pendingOrder?.id===id) {
      if (user) forgetCheckout(user.id);
      setPendingOrder(null); setIsPaymentOpen(false);
    }
    showToast(result.status==="EXPIRED" ? "Đơn đã hết hạn thanh toán." : "Đã hủy đơn và trả nguyên liệu về kho.","info");
    await fetchOrders();
  }

  async function handleReorder(order: OrderHistoryItem) {
    if (!order.items || order.items.length === 0) return;

    let freshCatalog: Product[];
    try {
      const fetched = await fetchProducts(API_URL);
      if (!Array.isArray(fetched) || fetched.length === 0) {
        const errorMsg = "Không thể đặt lại đơn hàng do danh mục sản phẩm từ hệ thống hiện đang trống hoặc chưa sẵn sàng.";
        setReorderNotice(errorMsg);
        alert(errorMsg);
        return;
      }
      freshCatalog = fetched;
      setProducts(fetched);
    } catch (err) {
      console.error("Lỗi làm mới danh mục sản phẩm khi đặt lại đơn hàng:", err);
      const errorMsg = "Không thể đặt lại đơn hàng do không thể xác minh dữ liệu sản phẩm mới nhất từ hệ thống. Vui lòng thử lại sau.";
      setReorderNotice(errorMsg);
      alert(errorMsg);
      return;
    }

    const planned: CartSelection[] = [...cartItems];
    let addedCount = 0;
    const warnings: string[] = [];
    const currentCartQuantities: Record<number, number> = {};
    for (const ci of cartItems) {
      currentCartQuantities[ci.productId] = (currentCartQuantities[ci.productId] || 0) + ci.quantity;
    }

    for (const item of order.items) {
      const liveProduct = freshCatalog.find((p) => p.id === item.productId);
      const itemName = item.productName || liveProduct?.name || `Món #${item.productId}`;

      if (!liveProduct) {
        warnings.push(`Món "${itemName}" đã ngừng kinh doanh`);
        continue;
      }
      if (!liveProduct.isAvailable) {
        warnings.push(`Món "${liveProduct.name}" tạm ngừng kinh doanh`);
        continue;
      }
      if (typeof liveProduct.stock !== "number" || isNaN(liveProduct.stock) || liveProduct.stock < 0) {
        warnings.push(`Món "${liveProduct.name}" thiếu dữ liệu tồn kho hợp lệ từ hệ thống`);
        continue;
      }

      const currentStock = liveProduct.stock;
      if (currentStock === 0) {
        warnings.push(`Món "${liveProduct.name}" đã hết hàng (tồn kho: 0)`);
        continue;
      }

      const alreadyInCart = currentCartQuantities[liveProduct.id] || 0;
      let remainingStock = Math.max(0, currentStock - alreadyInCart);
      if (liveProduct.recipeCapacity !== undefined) {
        try {
          remainingStock = await quotePortions(item.productId, item.size, item.toppings ?? [], planned);
        } catch {
          warnings.push(`Chưa xác minh được nguyên liệu cho ${itemName}`);
          continue;
        }
      }

      if (remainingStock <= 0) {
        warnings.push(
          `Món "${liveProduct.name}" không thể thêm (trong giỏ đã có ${alreadyInCart} ly, đạt giới hạn kho: ${currentStock})`
        );
        continue;
      }

      const qtyToAdd = Math.min(item.quantity, remainingStock);
      if (qtyToAdd < item.quantity) {
        warnings.push(
          `Món "${liveProduct.name}" chỉ còn ${remainingStock} ly khả dụng (yêu cầu ${item.quantity} ly). Đã thêm ${qtyToAdd} ly.`
        );
      }

      if (!isCurrent()) return;
      if (!addItemToCart(
        liveProduct,
        item.size,
        item.toppings || [],
        item.note || "",
        qtyToAdd
      )) {
        warnings.push(`Chưa thể thêm ${itemName}. Hãy kiểm tra lựa chọn hoặc giỏ hàng.`);
        continue;
      }

      planned.push({productId:item.productId,size:item.size,toppings:item.toppings ?? [],quantity:qtyToAdd});
      currentCartQuantities[liveProduct.id] = (currentCartQuantities[liveProduct.id] || 0) + qtyToAdd;
      addedCount += qtyToAdd;
    }

    if (addedCount > 0) {
      setIsCartOpen(true);
      if (warnings.length > 0) {
        setReorderNotice(`Đã thêm ${addedCount} món vào giỏ hàng. Cảnh báo: ${warnings.join("; ")}.`);
      } else {
        setReorderNotice(`Đã thêm toàn bộ món từ đơn ${order.orderCode || `#${order.id}`} vào giỏ hàng.`);
      }
      showToast(`Đã thêm ${addedCount} món vào giỏ hàng!`, "success");
    } else {
      const errorMsg = warnings.length > 0
        ? `Không thể đặt lại đơn hàng: ${warnings.join("; ")}.`
        : "Không thể đặt lại đơn hàng vì các sản phẩm hiện không khả dụng.";
      setReorderNotice(errorMsg);
      alert(errorMsg);
    }
  }

  function openOrderTicket(latestOrder: OrderHistoryItem) {
    const items: CartItem[] = (latestOrder.items || []).map((i) => ({
      key: `hist-${latestOrder.id}-${i.id}`,
      productId: i.productId,
      productName: i.productName,
      basePrice: Number(i.unitPrice),
      size: i.size,
      toppings: i.toppings || [],
      note: i.note || "",
      unitPrice: Number(i.unitPrice),
      quantity: i.quantity,
      subtotal: Number(i.subtotal),
    }));

    setBuzzerTicket({
      orderId: latestOrder.id,
      pickupCode: latestOrder.pickupCode,
      orderCode: latestOrder.orderCode || `#BL-${latestOrder.id}`,
      status: latestOrder.status,
      pickupMethod: latestOrder.pickupMethod,
      tableNumber: latestOrder.tableNumber || undefined,
      totalAmount: Number(latestOrder.totalAmount),
      items,
    });
    setIsBuzzerOpen(true);
  }

  async function handlePayHistoricalOrder(orderId: number) {
    if (paymentInFlight.current) return;
    const request = ++payingFromHistory.current;
    if (!authToken || !user) {
      openAuthModal("login", false);
      return;
    }

    try {
      const res = await fetch(`${API_URL}/orders/${orderId}`, {
        headers: { Authorization: `Bearer ${authToken}` },
        cache: "no-store",
      });

      if (!isCurrent() || request !== payingFromHistory.current) return;
      if (res.status === 401) {
        endSession("expired");
        return;
      }

      if (!res.ok) {
        throw new Error("Không thể kiểm tra thông tin đơn hàng từ hệ thống.");
      }

      const freshOrder: OrderHistoryItem = await res.json();
      if (!isCurrent() || request !== payingFromHistory.current || paymentInFlight.current) return;
      if (!freshOrder || freshOrder.id !== orderId) {
        throw new Error("Thông tin đơn hàng không hợp lệ.");
      }

      if (freshOrder.payable === false || (freshOrder.status !== "PENDING" && freshOrder.status !== "PAYMENT_FAILED")) {
        showToast(
          `Đơn hàng #${orderId} hiện ở trạng thái ${freshOrder.status}, không thể thanh toán tiếp.`,
          "error"
        );
        if (authToken) void fetchOrders();
        return;
      }

      // PATCH-A: Historical Order Amount Must Fail Closed
      // Refreshed backend amount must be finite, within valid payable range (> 0), conforming to backend contract.
      // Remove fallback from freshOrder.totalAmount to expectedAmount or zero.
      const rawAmount = freshOrder.totalAmount;
      const parsedAmount = typeof rawAmount === "number" ? rawAmount : Number(rawAmount);

      if (
        rawAmount === null ||
        rawAmount === undefined ||
        typeof rawAmount === "boolean" ||
        !Number.isFinite(parsedAmount) ||
        Number.isNaN(parsedAmount) ||
        parsedAmount <= 0
      ) {
        showToast(
          `Đơn hàng #${orderId} có số tiền thanh toán không hợp lệ từ máy chủ. Không thể thanh toán.`,
          "error"
        );
        return;
      }

      // PATCH-B: Historical Ticket Items Must Never Use Current Cart
      // Use only items from the backend order. If missing or invalid, map to an empty array.
      const mappedItems = ticketItemsFromOrder(freshOrder);

      setPendingOrder({
        id: freshOrder.id,
        status: freshOrder.status,
        expiresAt: freshOrder.expiresAt,
        paymentMode: freshOrder.paymentMode,
        displayDeadline: displayDeadline(freshOrder.expiresAt,freshOrder.serverTime),
        totalAmount: parsedAmount,
        items: mappedItems,
        isHistorical: true,
      });

      if (freshOrder.pickupMethod === "AT_TABLE") {
        setPickupMethod("AT_TABLE");
        if (freshOrder.tableNumber) setTableNumber(freshOrder.tableNumber);
      } else {
        setPickupMethod("AT_COUNTER");
      }

      setSelectedPaymentMethod(rememberedAttempt(user.id, orderId)?.method ?? "VIETQR");
      setPaymentError("");
      setIsBuzzerOpen(false);
      setIsPaymentOpen(true);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Lỗi khi chuẩn bị thanh toán đơn hàng.";
      showToast(msg, "error");
    }
  }

  const ticketId = isBuzzerOpen ? buzzerTicket?.orderId : undefined;
  useEffect(() => {
    if (!ticketId || !authToken) return;
    const request = new AbortController();
    let trackHandover = false;
    async function refresh() {
      try {
        const response = await fetch(`${API_URL}/orders/${ticketId}`, {
          headers: { Authorization: `Bearer ${authToken}` },
          signal: request.signal,
          cache: "no-store",
        });
        if (request.signal.aborted) return;
        if (response.status === 401) {
          endSession("expired");
          return;
        }
        if (!response.ok) throw new Error("Không thể đọc trạng thái đơn.");
        const order: OrderHistoryItem = await response.json();
        if (request.signal.aborted) return;
        if (order.id !== ticketId || !order.status) throw new Error("Phản hồi đơn hàng không hợp lệ.");
        trackHandover = !!order.pickupCode && ["PAID","PREPARING","READY"].includes(order.status);
        setBuzzerTicket((ticket) => (ticket?.orderId === order.id ? { ...ticket, status: order.status, pickupCode: order.pickupCode } : ticket));
        setOrders((history) => history.map((item) => (item.id === order.id ? order : item)));
      } catch {
        if (request.signal.aborted) return;
      }
    }
    let busy = false;
    async function poll() {
      if (busy || document.hidden) return;
      busy = true;
      try { await refresh(); } finally { busy = false; }
    }
    void poll();
    const timer = window.setInterval(() => { if (trackHandover) void poll(); }, 5000);
    return () => { request.abort(); window.clearInterval(timer); };
  }, [ticketId, authToken, endSession]);

  // ================= 8. XỬ LÝ AUTH SUBMIT & LOGOUT =================
  async function handleAuthSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (authLoading) return;
    setAuthError("");

    const email = authEmail.trim();
    const password = authPassword;

    if (!email) {
      setAuthError("Vui lòng nhập email.");
      return;
    }
    if (!password || password.length < 6) {
      setAuthError("Mật khẩu phải có tối thiểu 6 ký tự.");
      return;
    }

    setAuthLoading(true);
    try {
      if (authMode === "register") {
        const regRes = await fetch(`${API_URL}/auth/register`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password }),
        });
        const regData = await regRes.json().catch(() => ({}));
        if (!regRes.ok) {
          const detail = regData?.message || "Đăng ký không thành công.";
          throw new Error(Array.isArray(detail) ? detail.join(", ") : detail);
        }
      }

      const loginRes = await fetch(`${API_URL}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const loginData = await loginRes.json().catch(() => ({}));
      if (!loginRes.ok) {
        const detail = loginData?.message || "Đăng nhập không thành công.";
        throw new Error(Array.isArray(detail) ? detail.join(", ") : detail);
      }

      const { accessToken, user: loggedUser } = loginData;
      if (!accessToken || !loggedUser) {
        throw new Error("Không nhận được token xác thực.");
      }

      if (!isCurrent()) return;
      authController.setSession(accessToken, loggedUser);
      setIsAuthOpen(false);
      setAuthEmail("");
      setAuthPassword("");
      showToast(`Xin chào, ${loggedUser.email}! ☕`, "success");

      if (resumeCheckoutAfterAuth) {
        setIsCartOpen(true);
        setShowCheckoutForm(true);
        setResumeCheckoutAfterAuth(false);
      }
    } catch (err: unknown) {
      setAuthError(err instanceof Error ? err.message : "Đã có lỗi xảy ra.");
    } finally {
      setAuthLoading(false);
    }
  }

  function handleLogout() {
    window.history.replaceState(null, "", "#menu");
    endSession("logout");
  }

  // ================= 9. LOAD INITIAL PRODUCTS VÀ SYNC LOCATION =================
  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError("");
      try {
        const data = await fetchProducts(API_URL);
        if (!cancelled) setProducts(Array.isArray(data) ? data : []);
      } catch (err: unknown) {
        if (!cancelled) setError(err instanceof Error ? err.message : "Không thể tải danh sách sản phẩm.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    function handleLocation() {
      const hash = window.location.hash;
      if (hash === "#login") openAuthModal("login");
      else if (hash === "#orders" || hash === "#history") {
        setActiveNav("orders");
        setIsCartOpen(false);
      }
      else if (hash === "#account" || hash === "#inventory") setActiveNav("account");
      else if (hash === "#menu") setActiveNav("menu");
      else if (hash === "#top") {
        if (typeof window !== "undefined") {
          window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
        }
        setActiveNav("home");
      }
      else setActiveNav(initialView);
    }
    handleLocation();
    window.addEventListener("hashchange", handleLocation);
    window.addEventListener("popstate", handleLocation);
    return () => {
      window.removeEventListener("hashchange", handleLocation);
      window.removeEventListener("popstate", handleLocation);
    };
  }, [initialView, openAuthModal]);

  // Products refresh helper
  const refreshProducts = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await fetchProducts(API_URL);
      setProducts(Array.isArray(data) ? data : []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Không thể tải danh sách sản phẩm.");
    } finally {
      setLoading(false);
    }
  }, []);

  // The inventory shortcut waits for the authenticated account screen to mount.
  useEffect(() => {
    if (activeNav === "account" && user?.role === "ADMIN" && window.location.hash === "#inventory") {
      document.getElementById("stock-title")?.scrollIntoView?.({block:"start"});
    }
  }, [activeNav, user?.role]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      const matchesSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        (p.description && p.description.toLowerCase().includes(q));
      const cat = String(getCategory(p));
      const matchesCategory =
        selectedCategory === "Tất cả" ||
        cat === selectedCategory ||
        (selectedCategory === "Espresso & Cold Brew" && cat === "Cold Brew & Espresso") ||
        (selectedCategory === "Cold Brew & Espresso" && cat === "Espresso & Cold Brew");
      return matchesSearch && matchesCategory;
    });
  }, [products, search, selectedCategory]);

  return (
    <div className="min-h-screen bg-[#FDFCFA] text-[#3D261D] flex flex-col font-sans">
      {/* 1. Header Navigation */}
      <Header
        currentView={activeNav}
        onNavigate={navigate}
        cartCount={totalCartQuantity}
        cartTotal={totalCartPrice}
        onOpenCart={() => setIsCartOpen(true)}
        userEmail={user?.email}
        onOpenAuth={() => openAuthModal("login")}
        onLogout={handleLogout}
      />

      {/* 2. Main Body: Switch according to activeNav */}
      <main className="flex-1">
        {optionsFailed && <p role="alert" className="mx-auto max-w-6xl p-4">Chưa tải được size và topping. <button className="underline" onClick={refreshProducts}>Tải lại thực đơn</button></p>}
        {user && authToken && <OrderExpiryNotices key={`expiry-notices-${user.id}`} apiUrl={API_URL} token={authToken} onExpired={handleExpiredOrders} />}
        {activeNav === "home" && (
          <HomeScreen
            products={products}
            loading={loading}
            error={error}
            onRetry={refreshProducts}
            onNavigateToMenu={(category) => {
              setSearch("");
              setSelectedCategory(category ?? "Tất cả");
              navigate("menu");
            }}
            onOpenProduct={handleOpenProductModal}
            onQuickAdd={handleQuickAdd}
            cartCounts={cartCountsByProductId}
          />
        )}

        {activeNav === "menu" && (
          <MenuScreen
            products={filteredProducts}
            categories={products.some(p => p.categoryName) ? ["Tất cả", ...new Set(products.map(p => String(getCategory(p))))] : undefined}
            loading={loading}
            error={error}
            onRetry={refreshProducts}
            search={search}
            onSearchChange={setSearch}
            selectedCategory={selectedCategory}
            onCategoryChange={setSelectedCategory}
            onOpenProduct={handleOpenProductModal}
            onQuickAdd={handleQuickAdd}
            cartCounts={cartCountsByProductId}
          />
        )}

        {activeNav === "orders" && (
          <OrderHistory
            canManageOrders={user?.role === "STAFF" || user?.role === "ADMIN"}
            key={user?.id}
            paymentHistory={authToken ? { apiUrl: API_URL, token: authToken } : undefined}
            orders={orders}
            loading={ordersLoading}
            error={ordersError}
            onRetry={fetchOrders}
            isAuthenticated={!!authToken}
            onOpenLogin={() => openAuthModal("login")}
            onCancel={cancelUnpaidOrder}
            onReorder={handleReorder}
            onViewConfirmationTicket={openOrderTicket}
            onPayOrder={(order) => void handlePayHistoricalOrder(order.id)}
            reorderNotice={reorderNotice}
            onGoMenu={() => navigate("menu")}
          />
        )}

        {activeNav === "account" && (user?.role === "STAFF" || user?.role === "ADMIN") && (
          <div className="mx-auto max-w-lg px-4 pt-4">
            <a href="/store" className="inline-flex min-h-11 items-center rounded-xl bg-[#3d261d] px-5 font-bold text-white">Mở hàng đợi pha chế</a>
          </div>
        )}
        {activeNav === "account" && (
          <AccountScreen
            token={authToken ?? undefined}
            user={user}
            isAuthenticated={!!authToken}
            onOpenLogin={() => openAuthModal("login")}
            onLogout={handleLogout}
            orders={orders}
            loading={ordersLoading}
            error={ordersError}
            onNavigateToHistory={() => navigate("orders")}
          />
        )}
        {activeNav === "account" && user && authToken && <CustomerProfile key={user.id} token={authToken} />}
        {activeNav === "account" && user?.role === "ADMIN" && authToken && (
          <InventoryPanel key={`inventory-${user.id}`} token={authToken} />
        )}
      </main>

      {/* 3. Product Detail Modal */}
      <ProductModal
        options={options}
        isOpen={isProductModalOpen}
        product={selectedProduct}
        getAvailability={selectedProduct?.recipeCapacity !== undefined ? getAvailability : undefined}
        loadingDetail={loadingDetail}
        detailError={detailError}
        cartCount={selectedProduct ? cartCountsByProductId[selectedProduct.id] || 0 : 0}
        onClose={handleCloseProductModal}
        onAddToCart={handleAddToCartFromModal}
      />

      {/* 4. Cart Drawer */}
      <CartDrawer
        options={options}
        key={user?.id ?? "guest"}
        onQuotePromotion={authToken ? async (value,mode) => {
          const cartRevision = await cart.flush();
          const response = await fetch(API_URL + (mode==="code"?"/promotions/quote":"/loyalty/quote"), {method:"POST",
            headers:{Authorization:"Bearer " + authToken,"Content-Type":"application/json"},body:JSON.stringify({...mode==="code"?{code:value}:{points:Number(value)},cartRevision})});
          const result = await response.json();
          if (!response.ok) throw new Error(Array.isArray(result.message) ? result.message.join(", ") : result.message || "Chưa thể áp dụng mã.");
          return result;
        } : undefined}
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        cartItems={cartItems}
        products={products}
        onUpdateQuantity={updateCartItemQuantity}
        onRemoveItem={removeCartItem}
        onClearCart={handleClearCart}
        showCheckoutForm={showCheckoutForm}
        onStartCheckout={handleStartCheckout}
        customerName={customerName}
        onCustomerNameChange={setCustomerName}
        customerPhone={customerPhone}
        onCustomerPhoneChange={setCustomerPhone}
        onProceedOrder={handlePlaceOrder}
        isCreatingOrder={submittingOrder || !!cart.error}
        pendingOrder={pendingOrder}
        onOpenPaymentModal={() => setIsPaymentOpen(true)}
        onEditItem={async (item,size,toppings,note)=>{
          const rest=cartItems.filter(row=>row.key!==item.key);
          try {
            if (await quotePortions(item.productId,size,toppings,rest)<item.quantity) {
              showToast("Không đủ nguyên liệu cho lựa chọn này.","warning");
              return false;
            }
            const key=buildCartItemKey(item.productId,size,toppings,note);
            const unitPrice=configuredPrice(item.basePrice,size,toppings,options);
            if (unitPrice===null || toppings.length>5) {showToast("Vui lòng chọn size đang bán và tối đa 5 topping.","warning");return false;}
            setCartItems(previous=>{
              const other=previous.filter(row=>row.key!==item.key);
              const quantity=item.quantity+(other.find(row=>row.key===key)?.quantity ?? 0);
              const updated={...item,key,size,toppings,note:note.trim(),unitPrice,quantity,subtotal:unitPrice*quantity};
              return [...other.filter(row=>row.key!==key),updated];
            });
            setPendingOrder(null);
            return true;
          } catch { showToast("Chưa thể lưu lựa chọn cho món.","error"); return false; }
        }}
        cartNotice={cart.notice}
        loadingCart={cart.busy && !canEdit()}
        onRefreshCart={cart.refresh}
        onAcceptPrices={cart.notice.includes("đã đổi giá") ? ()=>setCartItems([...cartItems]) : undefined}
        orderError={orderError}
        onNewOrder={() => {
          if (user) forgetCheckout(user.id);
          setPendingOrder(null);
          setShowCheckoutForm(true);
          setOrderError("");
        }}
        onExploreMenu={() => navigate("menu")}
      />

      {/* 5. Auth Modal */}
      <AuthModal
        isOpen={isAuthOpen}
        onClose={closeAuthModal}
        mode={authMode}
        onModeChange={setAuthMode}
        email={authEmail}
        onEmailChange={setAuthEmail}
        password={authPassword}
        onPasswordChange={setAuthPassword}
        onSubmit={handleAuthSubmit}
        loading={authLoading}
        error={authError}
      />

      {/* 6. Cashless Checkout Screen / Modal */}
      {pendingOrder && isPaymentOpen && (
        <CheckoutScreen
          key={pendingOrder.id}
          isOpen={isPaymentOpen}
          onClose={() => setIsPaymentOpen(false)}
          orderId={pendingOrder.id}
          expiresAt={pendingOrder.expiresAt}
          displayDeadline={pendingOrder.displayDeadline}
          paymentMode={pendingOrder.paymentMode}
          totalAmount={pendingOrder.totalAmount ?? 0}
          pickupMethod={pickupMethod}
          onPickupMethodChange={setPickupMethod}
          tableNumber={tableNumber}
          onTableNumberChange={setTableNumber}
          paymentMethod={selectedPaymentMethod}
          onPaymentMethodChange={setSelectedPaymentMethod}
          testMode={testMode}
          onTestModeChange={setTestMode}
          showTestControls={showPaymentTestControls}
          onConfirmPayment={handleProcessPayment}
          processing={paying}
          paymentError={paymentError}
        />
      )}

      {/* 7. Order Confirmation / Digital Buzzer Dialog */}
      {buzzerTicket && (
        <OrderConfirmation
          isOpen={isBuzzerOpen}
          onClose={() => {
            setIsBuzzerOpen(false);
            setIsCartOpen(false);
          }}
          orderId={buzzerTicket.orderId}
          orderCode={buzzerTicket.orderCode}
          pickupCode={buzzerTicket.pickupCode}
          status={buzzerTicket.status}
          pickupMethod={buzzerTicket.pickupMethod}
          tableNumber={buzzerTicket.tableNumber}
          totalAmount={buzzerTicket.totalAmount}
          items={buzzerTicket.items}
          onViewHistory={() => {
            setIsBuzzerOpen(false);
            setIsCartOpen(false);
            navigate("orders");
            if (authToken) void fetchOrders();
          }}
          onContinueShopping={() => {
            setIsBuzzerOpen(false);
            setIsCartOpen(false);
            navigate("menu");
          }}
          onPayPendingOrder={(orderId) => {
            void handlePayHistoricalOrder(orderId);
          }}
        />
      )}

      {/* 8. Toast Feedback System */}
      {!isPaymentOpen && !isBuzzerOpen && <ToastContainer toasts={toasts} onDismiss={dismissToast} />}
    </div>
  );
}
