import { generatePaymentIdempotencyKey } from "./menu-controller.mjs";

type Method = "VIETQR" | "MOMO" | "CARD";
type Attempt = { key: string; method: Method; amount: number };
const memory = new Map<string, Attempt>();
const prefix = (user: number) => "brewlite_payment_v1_" + user + "_";
const slot = (user: number, order: number) => prefix(user) + order;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

// A timeout is not a failed payment. Retry with the same key and fingerprint,
// even after leaving the dialog or refreshing a tab. Never cache contact data.
export function rememberedAttempt(user: number, order: number): Attempt | undefined {
  const name = slot(user, order);
  const cached = memory.get(name);
  if (cached) return cached;
  try {
    const saved = JSON.parse(sessionStorage.getItem(name) ?? "null");
    if (saved && typeof saved.key === "string" && uuid.test(saved.key) &&
        ["VIETQR", "MOMO", "CARD"].includes(saved.method) &&
        Number.isFinite(saved.amount) && saved.amount > 0) return saved;
  } catch { /* Storage disabled or corrupted. */ }
}

export function beginPayment(user: number, order: number, method: Method, amount: number) {
  const saved = rememberedAttempt(user, order);
  if (saved) {
    if (saved.method !== method || saved.amount !== amount) {
      throw new Error("Lần thanh toán trước chưa rõ kết quả. Chọn lại phương thức " +
        saved.method + " hoặc kiểm tra lịch sử giao dịch trước khi tiếp tục.");
    }
    return saved.key;
  }
  const next = { key: generatePaymentIdempotencyKey(), method, amount };
  memory.set(slot(user, order), next);
  try { sessionStorage.setItem(slot(user, order), JSON.stringify(next)); } catch { /* In-memory fallback. */ }
  return next.key;
}

export function finishPayment(user: number, order: number) {
  memory.delete(slot(user, order));
  try { sessionStorage.removeItem(slot(user, order)); } catch { /* Optional storage. */ }
}

export function clearPaymentAttempts(user: number) {
  const belongsToUser = (name: string) => name.startsWith(prefix(user));
  for (const name of memory.keys()) if (belongsToUser(name)) memory.delete(name);
  try {
    for (const name of Object.keys(sessionStorage)) if (belongsToUser(name)) sessionStorage.removeItem(name);
  } catch { /* Optional storage. */ }
}
