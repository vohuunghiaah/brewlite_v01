"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
type Campaign = {code:string; percent:number; minimum:number; quota:number; per_customer:number; used:number;
  starts_at:string; ends_at:string; retired_at:string|null};
type Props = {token:string; api:(token:string,path:string,init?:RequestInit)=>Promise<Campaign[]>};
const input = "mt-1 min-h-11 w-full rounded-lg border border-[#af9b8a] px-3";
const button = "min-h-11 rounded-lg border border-[#af9b8a] px-4 font-semibold disabled:opacity-50";
const date = new Intl.DateTimeFormat("vi-VN",{dateStyle:"short",timeStyle:"short"});

export function PromotionPanel({token,api}:Props) {
  const [list,setList] = useState<Campaign[]>([]);
  const [message,setMessage] = useState("");
  const [busy,setBusy] = useState(false);
  const refresh = async () => setList(await api(token,"/promotions"));
  useEffect(() => {
    let active = true;
    void api(token,"/promotions").then(rows => { if (active) setList(rows); })
      .catch(() => { if (active) setMessage("Chưa tải được danh sách mã."); });
    return () => { active = false; };
  },[token,api]);

  async function create(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const value = (key:string) => String(data.get(key));
    setBusy(true);
    try {
      const body = {code:value("code").trim(),percent:Number(value("percent")),minimum:Number(value("minimum")),
        quota:Number(value("quota")),perCustomer:Number(value("perCustomer")),
        startsAt:new Date(value("startsAt")).toISOString(),endsAt:new Date(value("endsAt")).toISOString()};
      await api(token,"/promotions",{method:"POST",body:JSON.stringify(body)});
      form.reset(); await refresh(); setMessage("Đã tạo mã ưu đãi.");
    } catch (e) { setMessage(e instanceof Error ? e.message : "Chưa tạo được mã."); }
    finally { setBusy(false); }
  }
  async function retire(code:string) {
    setBusy(true);
    try {
      await api(token,"/promotions/"+encodeURIComponent(code)+"/retire",{method:"POST"});
      await refresh(); setMessage("Đã dừng mã "+code+".");
    } catch (e) { setMessage(e instanceof Error ? e.message : "Chưa dừng được mã."); }
    finally { setBusy(false); }
  }

  return <details className="rounded-xl border border-[#ddcebf] bg-white p-4">
    <summary className="min-h-11 cursor-pointer font-bold">Quản lý mã ưu đãi</summary>
    <form onSubmit={create} className="grid gap-3 sm:grid-cols-2">
      <label>Mã ưu đãi<input className={input} required name="code" minLength={2} maxLength={32} pattern={String.raw`[A-Za-z0-9][A-Za-z0-9_\-]{1,31}`} /></label>
      <label>Giảm (%)<input className={input} name="percent" type="number" min="1" max="99" required /></label>
      <label>Đơn tối thiểu (đ)<input className={input} name="minimum" type="number" min="0" required /></label>
      <label>Tổng số lượt<input className={input} name="quota" type="number" min="1" required /></label>
      <label>Lượt mỗi khách<input className={input} name="perCustomer" type="number" min="1" required /></label>
      <label>Bắt đầu<input className={input} name="startsAt" type="datetime-local" required /></label>
      <label>Kết thúc<input className={input} name="endsAt" type="datetime-local" required /></label>
      <button className={button} disabled={busy}>Tạo mã ưu đãi</button>
    </form>
    <p role="status" className="mt-2">{message}</p>
    {list.length === 0 ? <p>Chưa có mã ưu đãi.</p> : <ul>{list.map(c=><li key={c.code} className="border-t py-3">
      <strong>{c.code} · Giảm {c.percent}%</strong>
      <p>Đơn từ {Number(c.minimum).toLocaleString("vi-VN")} đ · Đã dùng hoặc giữ {c.used}/{c.quota} lượt · Tối đa {c.per_customer} lượt mỗi khách</p>
      <p>{date.format(new Date(c.starts_at))} – {date.format(new Date(c.ends_at))}</p>
      {c.retired_at ? "Đã dừng" : <button className={button} type="button" disabled={busy} onClick={()=>void retire(c.code)}>Dừng mã {c.code}</button>}
    </li>)}</ul>}
  </details>;
}
