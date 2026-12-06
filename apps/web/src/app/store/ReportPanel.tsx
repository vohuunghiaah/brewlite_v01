"use client";

import { useState } from "react";
import type { FormEvent } from "react";

type Figures = {day:string|null; received:string; refunded:string; revenue:string; cost:string|null; profit:string|null; orders:number; missingCostLines:number};
type Report = {asOf:string;from:string;to:string;totals:Figures;daily:Figures[];untrackedPayments:number;
  bestSellers:{productId:number;name:string;quantity:string}[];
  stock:{id:number;name:string;unit:string;onHand:string;reserved:string;available:string;low:boolean;active:boolean}[]};
type Props = {token:string;api:(token:string,path:string)=>Promise<Report>};
const money = (v:string|null) => v===null ? "Thiếu giá vốn" : Number(v).toLocaleString("vi-VN")+" đ";
const field = "min-h-11 rounded-lg border border-[#af9b8a] bg-white px-3";
const dayFormat = new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Ho_Chi_Minh",year:"numeric",month:"2-digit",day:"2-digit"});

export function ReportPanel({token,api}:Props) {
  const today = dayFormat.format(new Date());
  const [result,setResult] = useState<Report|null>(null);
  const [error,setError] = useState("");
  const [busy,setBusy] = useState(false);
  async function run(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setBusy(true); setError("");
    try {
      setResult(await api(token,"/store/reports?"+new URLSearchParams({from:String(data.get("from")),to:String(data.get("to"))})));
    } catch (e) { setResult(null); setError(e instanceof Error ? e.message : "Chưa tải được báo cáo."); }
    finally {setBusy(false);}
  }

  return <details className="rounded-xl border border-[#ddcebf] bg-white p-4">
    <summary className="min-h-11 cursor-pointer font-bold">Báo cáo cửa hàng</summary>
    <form onSubmit={run} className="flex flex-wrap items-end gap-3">
      <label className="grid gap-1">Từ ngày<input className={field} type="date" name="from" required defaultValue={today} /></label>
      <label className="grid gap-1">Đến ngày<input className={field} type="date" name="to" required defaultValue={today} /></label>
      <button disabled={busy} className="min-h-11 rounded-lg bg-[#503528] px-4 font-semibold text-white">{busy ? "Đang tải…" : "Xem báo cáo"}</button>
    </form>
    {error && <p role="alert">{error}</p>}
    {result && <section aria-label="Kết quả báo cáo" className="mt-4 space-y-4">
      <h2 className="text-lg font-bold">{result.from} – {result.to} · Giờ Việt Nam</h2>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {([["Doanh thu thuần",money(result.totals.revenue)],["Giá vốn theo công thức khi đặt",money(result.totals.cost)],
          ["Lợi nhuận gộp",money(result.totals.profit)],["Tiền đã thu",money(result.totals.received)],
          ["Tiền đã hoàn",money(result.totals.refunded)],["Đơn ghi nhận bán",result.totals.orders]] as const)
          .map(([label,value])=><div className="rounded-lg bg-[#faf6f0] p-3" key={label}><dt>{label}</dt><dd className="font-bold">{value}</dd></div>)}
      </dl>
      {!!result.untrackedPayments && <p>Có {result.untrackedPayments} giao dịch cũ trong hệ thống thiếu mốc thu tiền. Doanh thu theo ngày có thể chưa đầy đủ.</p>}
      {!!result.totals.missingCostLines && <p>{result.totals.missingCostLines} dòng món bán thiếu thông tin giá vốn.</p>}
      {result.daily.length ? <div className="overflow-x-auto"><table className="w-full text-left text-sm">
        <caption className="text-left font-bold">Các ngày phát sinh giao dịch</caption>
        <thead><tr>{["Ngày","Doanh thu thuần","Giá vốn","Lợi nhuận gộp"].map(h=><th className="p-2" key={h}>{h}</th>)}</tr></thead>
        <tbody>{result.daily.map(d=><tr key={d.day} className="border-t"><th className="p-2">{d.day}</th><td>{money(d.revenue)}</td><td>{money(d.cost)}</td><td>{money(d.profit)}</td></tr>)}</tbody>
      </table></div> : <p>Không có giao dịch trong kỳ.</p>}
      <h3 className="font-bold">Món bán chạy theo số lượng</h3>
      {result.bestSellers.length ? <ol className="list-decimal pl-5">{result.bestSellers.map(p=><li key={p.productId}>{p.name} · {p.quantity} phần</li>)}</ol> : <p>Chưa ghi nhận món bán trong kỳ.</p>}
      <h3 className="font-bold">Tồn kho lúc {new Date(result.asOf).toLocaleString("vi-VN",{timeZone:"Asia/Ho_Chi_Minh"})}</h3>
      {result.stock.length ? <div className="overflow-x-auto"><table className="w-full text-left text-sm">
        <thead><tr>{["Nguyên liệu","Tồn thực tế","Đã giữ","Có thể dùng"].map(h=><th className="p-2" key={h}>{h}</th>)}</tr></thead>
        <tbody>{result.stock.map(i=><tr key={i.id} className="border-t"><th className="p-2">{i.name}{!i.active && " (ngừng dùng)"}</th>
          <td>{Number(i.onHand)} {i.unit}</td><td>{Number(i.reserved)} {i.unit}</td><td>{Number(i.available)} {i.unit}{i.low && " · chạm ngưỡng"}</td></tr>)}</tbody>
      </table></div> : <p>Chưa có nguyên liệu.</p>}
    </section>}
  </details>;
}
