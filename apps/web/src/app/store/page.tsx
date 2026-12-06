"use client";

import { CatalogPanel } from "./CatalogPanel";
import { TransactionPanel } from "./TransactionPanel";
import { LoyaltyAdmin } from "./LoyaltyAdmin";
import { ReportPanel } from "./ReportPanel";
import { PromotionPanel } from "./PromotionPanel";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { API_URL } from "../api-url";
import { createAuthController } from "../menu/menu-controller.mjs";

type Role = "STAFF" | "ADMIN" | "CUSTOMER";
type Step = "ACCEPT" | "START" | "READY" | "HANDOVER" | "INCIDENT";
interface Order {
  id: number; status: "PAID" | "PREPARING" | "READY"; accepted: boolean; incidents: number; latestIncident?: string;
  createdAt: string; pickupMethod: string; tableNumber: string | null;
  items: { name: string; size: string; quantity: number; toppings: string[]; note?: string }[];
}
interface Alert { id: number; name: string; unit: string; available: string; threshold: string }
interface Session { token: string | null; user: { id: number; role: Role } | null }

const button = "min-h-11 rounded-lg bg-[#503528] px-4 font-semibold text-white disabled:opacity-50";
const secondary = "min-h-11 rounded-lg border border-[#cdbba6] px-4 font-semibold text-[#503528]";
const field = "min-h-11 w-full rounded-lg border border-[#af9b8a] bg-white px-3 text-base";
const sizes: Record<string,string> = { SMALL:"S",MEDIUM:"M",LARGE:"L" };
const stages = { ACCEPT:"Nhận đơn",START:"Bắt đầu pha",READY:"Pha xong",HANDOVER:"Xác nhận giao",INCIDENT:"Ghi sự cố" };
const clock = new Intl.DateTimeFormat("vi-VN",{hour:"2-digit",minute:"2-digit"});
async function api(token: string, path: string, init?: RequestInit) {
  const response = await fetch(API_URL + path, { ...init, headers: { Authorization:"Bearer " + token,
    ...(init?.body && {"Content-Type":"application/json"}) }, cache:"no-store" });
  const data = await response.json();
  if (!response.ok) throw Object.assign(new Error(Array.isArray(data.message) ? data.message.join(", ") : data.message || "Chưa cập nhật được dữ liệu."), {status:response.status});
  return data;
}

function OrderCard({ order, token, refresh }: { order: Order; token: string; refresh: () => Promise<void> }) {
  const [code,setCode] = useState("");
  const [issue,setIssue] = useState("");
  const [showIssue,setShowIssue] = useState(false);
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState("");
  const pending = useRef<{ signature:string; id:string } | null>(null);
  const step = order.status === "READY" ? "HANDOVER" : order.status === "PREPARING" ? "READY" : order.accepted ? "START" : "ACCEPT";
  async function submit(action: Step) {
    const body = { action, ...(action === "INCIDENT" && {note:issue.trim()}), ...(action === "HANDOVER" && {pickupCode:code.trim()}) };
    const signature = JSON.stringify(body);
    if (pending.current?.signature !== signature) pending.current = {signature,id:crypto.randomUUID()};
    setBusy(true); setMessage("");
    try {
      await api(token, "/store/orders/" + order.id + "/actions", { method:"POST", body:JSON.stringify({...body,requestId:pending.current.id}) });
      pending.current = null; setIssue(""); setShowIssue(false);
      if (action === "INCIDENT") setMessage("Đã ghi sự cố.");
      await refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Chưa lưu được thao tác.");
      await refresh();
    } finally { setBusy(false); }
  }
  return <article aria-label={"Đơn #" + order.id} className="rounded-2xl border border-[#ddcdbb] bg-white p-5">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="text-xl font-bold">Đơn #{order.id}</h2>
      <span>{clock.format(new Date(order.createdAt))} · {order.pickupMethod === "AT_TABLE" ? "Bàn " + order.tableNumber : "Tại quầy"}</span>
    </div>
    <p className="my-2 font-semibold text-[#775130]">{({ACCEPT:"Chờ nhận đơn",START:"Đã nhận đơn",READY:"Đang pha chế",HANDOVER:"Chờ giao đồ uống"})[step]}</p>
    <ul className="mb-4 border-y border-[#eee1d2] py-2">{(order.items || []).map((item,index) => <li key={index} className="my-1">
      <strong>{item.quantity} × {item.name}</strong> · {sizes[item.size] || item.size}
      {!!item.toppings.length && <span> · {item.toppings.join(", ")}</span>}{item.note && <p className="text-sm">{item.note}</p>}
    </li>)}</ul>
    {order.latestIncident && <p className="mb-3 text-sm"><strong>Sự cố gần nhất</strong> · {order.latestIncident}</p>}
    {step === "HANDOVER" && <label className="mb-3 block">Mã nhận của khách
      <input className={field} maxLength={10} autoComplete="off" value={code} onChange={e=>setCode(e.target.value.toUpperCase())} />
    </label>}
    <div className="flex flex-wrap gap-2">
      <button className={button} disabled={busy || (step === "HANDOVER" && code.length !== 10)} onClick={()=>void submit(step)}>{stages[step]}</button>
      <button className={secondary} aria-expanded={showIssue} onClick={()=>setShowIssue(!showIssue)}>Báo sự cố{order.incidents ? " ("+order.incidents+")" : ""}</button>
    </div>
    {showIssue && <div className="mt-3 space-y-2"><label className="block">Nội dung sự cố
      <textarea className={field} maxLength={300} value={issue} onChange={e=>setIssue(e.target.value)} /></label>
      <button className={secondary} disabled={busy || !issue.trim()} onClick={()=>void submit("INCIDENT")}>Ghi sự cố</button></div>}
    {message && <p role="status" className="mt-2">{message}</p>}
  </article>;
}

function RoleForm({token}: {token:string}) {
  const [email,setEmail]=useState("");
  const [role,setRole]=useState<Role>("STAFF");
  const [confirm,setConfirm]=useState(false);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  return <details className="mt-6 rounded-xl border border-[#ddcdbb] bg-white p-4">
    <summary className="cursor-pointer font-bold">Quản lý quyền tài khoản</summary>
    <form className="mt-4 grid max-w-md gap-3" onSubmit={async e=>{
      e.preventDefault(); setMessage("");
      if (!confirm) { setConfirm(true); return; }
      setBusy(true);
      try { await api(token,"/store/accounts/role",{method:"POST",body:JSON.stringify({email,role})});
        setMessage("Đã lưu vai trò của " + email + "."); setConfirm(false); }
      catch (error) { setMessage(error instanceof Error ? error.message : "Chưa lưu được vai trò."); }
      finally { setBusy(false); }
    }}>
      <label>Email tài khoản<input className={field} type="email" required value={email} onChange={e=>{setEmail(e.target.value);setConfirm(false);}} /></label>
      <label>Vai trò<select className={field} value={role} onChange={e=>{setRole(e.target.value as Role);setConfirm(false);}}>
        <option value="CUSTOMER">Khách hàng</option><option value="STAFF">Nhân viên</option><option value="ADMIN">Quản trị viên</option>
      </select></label>
      <button className={button} disabled={busy}>{confirm ? "Xác nhận đổi quyền" : "Đổi vai trò"}</button>
      {message && <p role="status">{message}</p>}
    </form></details>;
}

function Queue({token, role}: {token:string; role:Role}) {
  const [after,setAfter]=useState(0);
  const [next,setNext]=useState<number | null>(null);
  const [orders,setOrders]=useState<Order[] | null>(null);
  const [alerts,setAlerts]=useState<Alert[]>([]);
  const [error,setError]=useState("");
  const active=useRef<AbortController | null>(null);
  const refresh=useCallback(async()=>{
    if (document.hidden) return;
    active.current?.abort();
    const request=new AbortController(); active.current=request;
    try {
      const [queue,stock]=await Promise.all([api(token,"/store/queue?after="+after,{signal:request.signal}),api(token,"/store/stock-alerts",{signal:request.signal})]);
      if (request.signal.aborted) return;
      setOrders(queue.orders); setNext(queue.next); setAlerts(stock); setError("");
    } catch (failure) {
      if (request.signal.aborted) return;
      if (failure && typeof failure==="object" && "status" in failure && [401,403].includes(Number(failure.status))) {setOrders([]);setAlerts([]);setNext(null);}
      setError(failure instanceof Error ? failure.message : "Chưa tải được hàng đợi.");
    }
  },[token,after]);
  useEffect(()=>{
    const initial=window.setTimeout(refresh,0);
    const timer=window.setInterval(refresh,10000);
    document.addEventListener("visibilitychange",refresh);
    return ()=>{active.current?.abort();window.clearTimeout(initial);window.clearInterval(timer);document.removeEventListener("visibilitychange",refresh);};
  },[refresh]);
  return <>
    <div className="mb-5 flex items-center justify-between gap-2"><h1 className="text-3xl font-bold">Hàng đợi pha chế</h1>
      <button className={secondary} onClick={()=>void refresh()}>Tải lại</button></div>
    {error && <p role="alert" className="mb-3">{error}</p>}
    {orders === null ? <p role="status">Đang tải đơn…</p> : orders.length ? <div className="grid gap-4 md:grid-cols-2">
      {orders.map(order=><OrderCard key={order.id} order={order} token={token} refresh={refresh} />)}
    </div> : !error && <p className="rounded-xl bg-white p-5">Chưa có đơn cần xử lý trên trang này.</p>}
    <nav aria-label="Trang hàng đợi" className="my-4 flex gap-2">{after>0 && <button className={secondary} onClick={()=>setAfter(0)}>Về đầu hàng đợi</button>}
      {next!==null && <button className={secondary} onClick={()=>setAfter(next)}>Xem các đơn tiếp theo</button>}</nav>
    <details className="rounded-xl border border-[#ddcdbb] bg-white p-4"><summary className="cursor-pointer font-bold">Nguyên liệu chạm ngưỡng ({alerts.length})</summary>
      {alerts.length ? <ul className="mt-2">{alerts.map(item=><li key={item.id}>{item.name} · còn {Number(item.available)} {item.unit} · ngưỡng {Number(item.threshold)} {item.unit}</li>)}</ul> :
        <p className="mt-2">Chưa có cảnh báo nguyên liệu.</p>}</details>
    {role==="ADMIN" && <><CatalogPanel token={token} api={api} /><RoleForm token={token} /><PromotionPanel token={token} api={api} /><ReportPanel token={token} api={api} /><LoyaltyAdmin token={token} api={api} /><TransactionPanel token={token} api={api} /></>}
  </>;
}

export default function StorePage() {
  const auth=useMemo(()=>createAuthController(),[]);
  const {token,user}=useSyncExternalStore<Session>(auth.subscribe,auth.getState,auth.getServerSnapshot);
  useEffect(()=>{
    const update=(event:StorageEvent)=>{if (event.key==="brewlite_access_token" || event.key==="brewlite_user" || event.key===null) window.location.reload();};
    window.addEventListener("storage",update); return ()=>window.removeEventListener("storage",update);
  },[]);
  return <main className="mx-auto min-h-screen max-w-6xl bg-[#faf6f0] px-5 py-6 text-[#3d261d] sm:px-8">
    <Link href="/menu#account" className="mb-5 inline-flex min-h-10 items-center font-semibold underline">Tài khoản BrewLite</Link>
    {token && user && (user.role==="STAFF" || user.role==="ADMIN") ? <Queue key={user.id} token={token} role={user.role} />
      : <p>Đăng nhập bằng tài khoản nhân viên hoặc quản trị để mở hàng đợi.</p>}
  </main>;
}
