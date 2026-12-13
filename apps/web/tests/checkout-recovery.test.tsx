import React from "react";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import MenuPage from "../src/app/menu/page";
import { beginPayment, clearPaymentAttempts, finishPayment, rememberedAttempt } from "../src/app/menu/payment-attempt";

const user = 713;
const intentKey = "brewlite_checkout_intent_" + user;
const accessKey = "brewlite_access_token";
const profileKey = "brewlite_user";
const resume = "/orders/checkouts/checkout-test-key";
const cart = { revision: 2, items: [], warnings: [] };
const order = {
  id: 410, totalAmount: "45000.00", status: "PENDING", payable: true, paymentMode: "sandbox",
  items: [], createdAt: "2026-01-01T00:00:00Z", serverTime: "2026-01-01T00:00:00Z",
  expiresAt: "2026-01-01T00:10:00Z", pickupMethod: "AT_COUNTER", orderCode: "DEMO-410",
};
const json = (value: unknown, status = 200) => ({
  ok: status >= 200 && status <= 299, status, json: async () => value,
} as Response);

function fixture(handle?: (url: string, options?: RequestInit) => Response | Promise<Response> | undefined) {
  global.fetch = jest.fn(async (input: RequestInfo | URL, options?: RequestInit) => {
    const url = new URL(String(input), "http://localhost").pathname;
    const special = handle?.(url, options);
    if (special) return special;
    if (url.endsWith("/cart")) return json(cart);
    if (url.endsWith(resume)) return json(order);
    if (url.endsWith("/orders/me")) return json([order]);
    if (url.endsWith("/orders/410")) return json(order);
    return json([]);
  });
}

beforeEach(() => {
  window.history.replaceState(null, "", "/menu");
  localStorage.clear();
  sessionStorage.clear();
  localStorage.setItem(accessKey, "session-fixture");
  localStorage.setItem(profileKey, JSON.stringify({id: user, email:"buyer@example.invalid"}));
  sessionStorage.setItem(intentKey, JSON.stringify({key: "checkout-test-key"}));
  fixture();
});

const originalFetch = global.fetch;
afterEach(() => {
  clearPaymentAttempts(user);
  clearPaymentAttempts(user + 1);
  global.fetch = originalFetch;
  localStorage.clear();
  sessionStorage.clear();
});

async function openPending() {
  fireEvent.click(await screen.findByRole("button", {name: /giỏ hàng: 0 món/i}));
  const pay = await screen.findByRole("button", {name: /tiếp tục thanh toán đơn #410/i});
  pay.focus();
  fireEvent.click(pay);
  return screen.findByRole("dialog", {name: "Thanh toán đơn #410"});
}

test("an unrelated empty cart still allows resuming a failed order and Escape restores the right drawer", async () => {
  fixture(url => url.endsWith(resume) ? json({...order,status:"PAYMENT_FAILED"}) : undefined);
  render(<MenuPage />);
  const dialog = await openPending();
  expect(within(dialog).getByRole("button", {name:/đóng cửa sổ thanh toán/i})).toHaveFocus();
  expect(within(dialog).getByRole("radio", {name:/VietQR/})).toBeChecked();
  fireEvent.keyDown(window, {key: "Escape"});
  expect(screen.getByRole("dialog", {name: "Giỏ hàng của bạn"})).toBeVisible();
  expect(screen.getByRole("button", {name:/tiếp tục thanh toán đơn #410/i})).toHaveFocus();
  expect(screen.getByText(/đơn #410 chưa thanh toán thành công/i)).toBeVisible();
});

test("an uncertain payment survives reopening, retries the same method/key and only a definitive failure rotates it", async () => {
  const attempts: {idempotencyKey:string; method:string; amount:number}[] = [];
  fixture((url, init) => {
    if (!url.endsWith("/payments")) return;
    attempts.push(JSON.parse(String(init?.body)));
    return attempts.length === 1 ? json({status:"PENDING",message:"Chưa rõ kết quả"})
      : json({status:"FAILED",message:"Thẻ bị từ chối"});
  });
  const first = render(<MenuPage />);
  const dialog = await openPending();
  fireEvent.click(within(dialog).getByRole("radio",{name:"Ví MoMo"}));
  fireEvent.click(within(dialog).getByRole("button",{name:"Xác nhận thanh toán"}));
  await screen.findByText("Chưa rõ kết quả");
  first.unmount();
  render(<MenuPage />);
  const resumed = await openPending();
  expect(within(resumed).getByRole("radio",{name:"Ví MoMo"})).toBeChecked();
  const confirm = within(resumed).getByRole("button",{name:"Xác nhận thanh toán"});
  fireEvent.click(confirm);
  await screen.findByText("Thẻ bị từ chối");
  fireEvent.click(confirm);
  await waitFor(() => expect(attempts).toHaveLength(3));
  expect(attempts[0]).toMatchObject({method:"MOMO",amount:45000});
  expect(attempts[1].idempotencyKey).toBe(attempts[0].idempotencyKey);
  expect(attempts[2].idempotencyKey).not.toBe(attempts[0].idempotencyKey);
});

test("payment identity is scoped to the buyer and order, with recovery after a new page load", () => {
  const key = beginPayment(user, 410, "MOMO", 45000);
  expect(beginPayment(user, 411, "MOMO", 45000)).not.toBe(key);
  const other = beginPayment(user + 1, 410, "MOMO", 45000);
  expect(other).not.toBe(key);
  expect(() => beginPayment(user, 410, "CARD", 45000)).toThrow(/chưa rõ kết quả/);
  expect(() => beginPayment(user, 410, "MOMO", 49000)).toThrow(/chưa rõ kết quả/);
  jest.isolateModules(() => {
    const reloaded = jest.requireActual<typeof import("../src/app/menu/payment-attempt")>("../src/app/menu/payment-attempt");
    expect(reloaded.beginPayment(user, 410, "MOMO", 45000)).toBe(key);
  });
  finishPayment(user, 410);
  expect(beginPayment(user, 410, "CARD", 45000)).not.toBe(key);
  clearPaymentAttempts(user);
  expect(rememberedAttempt(user, 411)).toBeUndefined();
  expect(rememberedAttempt(user + 1, 410)?.key).toBe(other);
});

test("tab switch clears the previous dialog, amounts and checkout keys without overwriting the new login", async () => {
  beginPayment(user, 410, "MOMO", 45000);
  render(<MenuPage />);
  await openPending();
  localStorage.setItem(accessKey, "new-session");
  localStorage.setItem(profileKey, JSON.stringify({id:user + 1,email:"second@example.invalid"}));
  fireEvent(window, new StorageEvent("storage",{key:accessKey,storageArea:localStorage}));
  await screen.findByText("second@example.invalid");
  expect(screen.queryByText(/#410/)).not.toBeInTheDocument();
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(rememberedAttempt(user, 410)).toBeUndefined();
  expect(sessionStorage.getItem(intentKey)).toBeNull();
  expect(localStorage.getItem(accessKey)).toBe("new-session");
});

test("a stale 401 from a historical payment cannot sign a later customer out", async () => {
  let finish!: (value: Response) => void;
  const delayed = new Promise<Response>(resolve => { finish = resolve; });
  window.history.replaceState(null, "", "/menu#orders");
  sessionStorage.removeItem(intentKey);
  fixture(url => url.endsWith("/orders/410") ? delayed : undefined);
  render(<MenuPage />);
  fireEvent.click(await screen.findByRole("button",{name:"Thanh toán"}));
  fireEvent.click(screen.getByRole("button",{name:/đăng xuất/i}));
  localStorage.setItem(accessKey, "new-session");
  localStorage.setItem(profileKey, JSON.stringify({id:user+1,email:"second@example.invalid"}));
  fireEvent(window, new StorageEvent("storage",{key:accessKey,storageArea:localStorage}));
  await screen.findByText("second@example.invalid");
  await act(async () => finish(json({},401)));
  expect(localStorage.getItem(accessKey)).toBe("new-session");
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

test("a 401 in a payment asks for a fresh login without leaving the old checkout mounted", async () => {
  fixture(url => url.endsWith("/payments") ? json({},401) : undefined);
  render(<MenuPage />);
  const dialog = await openPending();
  fireEvent.click(within(dialog).getByRole("button",{name:"Xác nhận thanh toán"}));
  await screen.findByText(/phiên đăng nhập đã hết hạn/i);
  expect(localStorage.getItem(accessKey)).toBeNull();
  expect(sessionStorage.getItem(intentKey)).toBeNull();
  expect(screen.queryByText(/#410/)).not.toBeInTheDocument();
});

test.each([
  {paymentMode: "disabled"},
  {expiresAt: "not-a-time"},
  {expiresAt: "2025-12-31T23:59:00Z"},
  {totalAmount: "0"},
])("the confirm button refuses unavailable, expired or invalid orders (%j)", async invalid => {
  fixture(url => url.endsWith(resume) ? json({...order,...invalid}) : undefined);
  render(<MenuPage />);
  const dialog = await openPending();
  expect(within(dialog).getByRole("button",{name:"Xác nhận thanh toán"})).toBeDisabled();
});
