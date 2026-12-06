"use client";

import { useEffect, useState } from "react";
import { formatVND } from "./Header";

type Status = "PENDING" | "FAILED" | "SUCCESS" | "REFUND_PENDING" | "REFUNDED";
interface Attempt {
  id: number;
  status: Status;
  amount: string;
  refundStatus?: "QUEUED"|"CONFIRMED"|"DECLINED"|null;
  method: string;
  events: { status: Status; occurredAt: string }[];
}

const labels: Record<Status, string> = {
  PENDING: "Chờ xác nhận", FAILED: "Thất bại", SUCCESS: "Thành công",
  REFUND_PENDING: "Đang hoàn tiền", REFUNDED: "Đã hoàn tiền",
};
const dateTime = new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "medium" });

export default function PaymentHistory({ apiUrl, token, orderId }: { apiUrl: string; token: string; orderId: number }) {
  const [attempts, setAttempts] = useState<Attempt[] | null>(null);
  const [retry, setRetry] = useState(0);
  const [error, setError] = useState(false);
  useEffect(() => {
    const request = new AbortController();
    fetch(apiUrl + "/payments/order/" + orderId + "/timeline", {
      headers: { Authorization: "Bearer " + token }, signal: request.signal, cache: "no-store",
    }).then(async response => {
      if (!response.ok) throw Error();
      const items: Attempt[] = await response.json();
      if (!request.signal.aborted) { setAttempts(items); setError(false); }
    }).catch(() => { if (!request.signal.aborted) setError(true); });
    return () => request.abort();
  }, [apiUrl, token, orderId, retry]);
  return <section aria-label={"Lịch sử thanh toán đơn #" + orderId} className="mt-4 border-t border-[#ded0bd] pt-3">
    <h3 className="font-bold text-[#3d261d]">Lịch sử thanh toán</h3>
    {error ? <p role="status">Chưa tải được giao dịch. <button type="button" className="underline"
      onClick={() => setRetry(value => value + 1)}>Thử lại</button></p>
      : attempts === null ? <p role="status">Đang tải giao dịch…</p>
      : !attempts.length ? <p>Đơn chưa có giao dịch.</p>
      : attempts.map(attempt => <div key={attempt.id} className="mt-3">
        <p className="font-semibold">Giao dịch #{attempt.id} · {formatVND(Number(attempt.amount))} · {labels[attempt.status]}</p>
        <ul>{attempt.refundStatus==="QUEUED" && <li>Yêu cầu hoàn tiền đang chờ đối soát.</li>}
        {attempt.refundStatus==="DECLINED" && <li>Cổng từ chối yêu cầu hoàn tiền.</li>}
        {attempt.events.map((event, index) => <li key={index}>
          <time dateTime={event.occurredAt}>{dateTime.format(new Date(event.occurredAt))}</time> · {labels[event.status]}
        </li>)}</ul>
      </div>)}
  </section>;
}
