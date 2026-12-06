"use client";

import { useCallback, useEffect, useRef, useState } from "react";

interface Notice {
  id: number;
  orderId: number;
  reason: "PAYMENT_WINDOW_ELAPSED";
}

interface Props {
  apiUrl: string;
  token: string;
  onExpired: (orderIds: number[]) => void;
}

export default function OrderExpiryNotices({ apiUrl, token, onExpired }: Props) {
  const [notices, setNotices] = useState<Notice[]>([]);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState<number | null>(null);
  const active = useRef<AbortController | null>(null);
  const acknowledged = useRef(new Set<number>());
  const url = apiUrl + "/account/order-notices";
  const refresh = useCallback(async () => {
    if (document.hidden) return;
    active.current?.abort();
    const request = new AbortController();
    active.current = request;
    try {
      const response = await fetch(url, { headers: { Authorization: "Bearer " + token }, cache: "no-store", signal: request.signal });
      if (!response.ok) throw Error();
      const items: Notice[] = await response.json();
      if (request.signal.aborted) return;
      const unread = items.filter(item => item.reason === "PAYMENT_WINDOW_ELAPSED" && !acknowledged.current.has(item.id));
      setNotices(unread);
      setError("");
      if (unread.length) onExpired(unread.map(item => item.orderId));
    } catch {
      if (!request.signal.aborted) setError("Chưa tải được thông báo đơn hàng.");
    }
  }, [onExpired, token, url]);

  useEffect(() => {
    void refresh();
    const interval = window.setInterval(refresh, 15000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      active.current?.abort();
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [refresh]);

  async function markRead(id: number) {
    setSaving(id);
    try {
      const result = await fetch(url + "/" + id + "/read", { method: "POST", headers: { Authorization: "Bearer " + token } });
      if (!result.ok) throw Error();
      acknowledged.current.add(id);
      setNotices(current => current.filter(notice => notice.id !== id));
      await refresh();
    } catch {
      setError("Chưa lưu được trạng thái đã đọc. Vui lòng thử lại.");
    } finally {
      setSaving(null);
    }
  }

  if (!notices.length && !error) return null;
  return <section aria-label="Thông báo đơn hàng" className="mx-auto my-3 max-w-3xl px-4 text-sm">
    {notices.map(notice => <div key={notice.id} className="mb-2 rounded-xl border border-[#ded0bd] bg-[#faf6f0] p-4 text-[#3d261d]">
      <p className="font-bold">Đơn #{notice.orderId} đã hết hạn thanh toán</p>
      <p className="my-1">Đã hết 10 phút giữ nguyên liệu. Bạn có thể đặt đơn mới từ giỏ hàng.</p>
      <button type="button" disabled={saving !== null} onClick={() => void markRead(notice.id)}
        aria-label={"Đánh dấu đã đọc cho đơn #" + notice.orderId} className="min-h-10 underline">Đánh dấu đã đọc</button>
    </div>)}
    {error && <p role="status">{error} <button type="button" className="underline" onClick={() => void refresh()}>Tải lại thông báo</button></p>}
  </section>;
}
