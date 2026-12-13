"use client";

import { AccountDirectory } from "./AccountDirectory";
import { MenuOptionPanel } from "./MenuOptionPanel";
import { StoreOrders, StoreAudit } from "./StoreHistory";
import { CatalogPanel } from "./CatalogPanel";
import { TransactionPanel } from "./TransactionPanel";
import { LoyaltyAdmin } from "./LoyaltyAdmin";
import { ReportPanel } from "./ReportPanel";
import { PromotionPanel } from "./PromotionPanel";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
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
const clock = new Intl.DateTimeFormat("vi-VN",{timeZone:"Asia/Ho_Chi_Minh",hour:"2-digit",minute:"2-digit"});
async function api(token: string, path: string, init?: RequestInit) {
  const response = await fetch(API_URL + path, { ...init, headers: { Authorization:"Bearer " + token,
    ...(init?.body && {"Content-Type":"application/json"}) }, cache:"no-store" });
  const data = await response.json();
  if (!response.ok) throw Object.assign(new Error(Array.isArray(data.message) ? data.message.join(", ") : data.message || "Chưa cập nhật được dữ liệu."), {status:response.status});
  return data;
}

function OrderCard({ order, token, refresh, onHandover }: { order: Order; token: string; refresh: () => Promise<void>; onHandover?: () => void }) {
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
      if (action === "HANDOVER") onHandover?.();
      pending.current = null; setIssue(""); setShowIssue(false);
      if (action === "INCIDENT") setMessage("Đã ghi sự cố.");
      await refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Chưa lưu được thao tác.");
      await refresh();
    } finally { setBusy(false); }
  }
  return <article aria-label={"Đơn #" + order.id} className="h-full rounded-2xl border border-[#ddcdbb] bg-white p-5 [overflow-wrap:anywhere]">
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
      <input className={field} maxLength={10} inputMode="text" autoCapitalize="characters" spellCheck={false} autoComplete="off" value={code} onChange={e=>setCode(e.target.value.toUpperCase())} />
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

const filters = [
  ["ALL", "Tất cả"], ["PAID", "Chờ pha"], ["PREPARING", "Đang pha"], ["READY", "Chờ giao"],
] as const;

function Queue({token, role, orderId}: {token:string; role:Role; orderId:number | null}) {
  const [filter,setFilter]=useState<(typeof filters)[number][0]>("ALL");
  const [handedOver,setHandedOver]=useState(false);
  const [updated,setUpdated]=useState("");
  const [denied,setDenied]=useState(false);
  const [after,setAfter]=useState(orderId === null ? 0 : orderId - 1);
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
      setDenied(false); setUpdated(clock.format(new Date()));
      setOrders(orderId === null ? queue.orders : queue.orders.filter((order:Order) => order.id === orderId));
      setNext(queue.next); setAlerts(stock); setError("");
    } catch (failure) {
      if (request.signal.aborted) return;
      if (failure && typeof failure==="object" && "status" in failure && [401,403].includes(Number(failure.status))) {setDenied(true);setOrders([]);setAlerts([]);setNext(null);}
      setError(failure instanceof Error ? failure.message : "Chưa tải được hàng đợi.");
    }
  },[token,after,orderId]);
  useEffect(()=>{
    const initial=window.setTimeout(refresh,0);
    const timer=window.setInterval(refresh,10000);
    document.addEventListener("visibilitychange",refresh);
    return ()=>{active.current?.abort();window.clearTimeout(initial);window.clearInterval(timer);document.removeEventListener("visibilitychange",refresh);};
  },[refresh]);
  if (denied) return <p role="alert">Phiên đã hết hạn hoặc tài khoản không còn quyền truy cập. Vui lòng đăng nhập lại.</p>;
  if (orderId !== null) {
    const order = orders?.[0];
    return <section className="mx-auto max-w-xl space-y-4">
      <h1 className="text-2xl font-extrabold">Chuyển trạng thái đơn #{orderId}</h1>
      {error && <p role="alert">{error}</p>}
      {orders === null && !error && <p role="status">Đang tải đơn…</p>}
      {handedOver ? <p role="status">Đã giao đồ uống. Đơn #{orderId} đã hoàn tất.</p> : order && <OrderCard order={order} token={token} refresh={refresh} onHandover={()=>setHandedOver(true)} />}
      {!handedOver && orders?.length === 0 && <p role="status">Đơn hiện không còn trong hàng đợi pha chế.</p>}
      <div className="flex flex-wrap items-center gap-4">
        <Link href="/store" className="inline-flex min-h-11 items-center font-semibold underline">Xem toàn bộ hàng đợi</Link>
        <button className={secondary} onClick={()=>void refresh()}>Tải lại</button>
      </div>
    </section>;
  }
  const match = (order:Order) => filter === "ALL" || order.status === filter;
  const admin = role === "ADMIN" && updated !== "";
  function goTo(cursor:number) {
    setFilter("ALL");
    setOrders(null);
    setNext(null);
    setAfter(cursor);
    window.scrollTo(0,0);
  }
  return <>
    <header className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Hàng đợi pha chế</h1>
        {updated && <p className="mt-1 text-sm text-espresso-muted">Cập nhật lúc {updated} · Giờ Việt Nam</p>}
      </div>
      <button className={secondary} onClick={()=>void refresh()}>Tải lại</button>
    </header>
    {admin && <nav aria-label="Lối tắt quản trị" className="mb-5 flex flex-wrap gap-x-5 border-y border-[#ddcdbb] text-sm font-semibold">
      <a className="inline-flex min-h-11 items-center underline" href="#operations">Đơn và nhật ký</a>
      <a className="inline-flex min-h-11 items-center underline" href="#catalog">Món và tài khoản</a>
      <a className="inline-flex min-h-11 items-center underline" href="#sales">Doanh thu và ưu đãi</a>
      <a className="inline-flex min-h-11 items-center underline" href="/menu#inventory">Kho và công thức</a>
    </nav>}
    {error && <p role="alert" className="mb-3 border-l-4 border-amber-700 bg-amber-50 p-3">{error} {orders && "Đang hiển thị dữ liệu lần tải trước."}</p>}
    {orders === null ? !error && <p role="status">Đang tải đơn…</p> : <>
      <details className="mb-5 rounded-xl border border-[#ddcdbb] bg-white px-4">
        <summary className="cursor-pointer py-3 font-bold">Nguyên liệu chạm ngưỡng ({alerts.length})</summary>
        {alerts.length ? <ul className="mb-4 divide-y divide-cream-dark">{alerts.map(item=><li className="py-2" key={item.id}>{item.name} · còn {Number(item.available)} {item.unit} · ngưỡng {Number(item.threshold)} {item.unit}</li>)}</ul> :
          <p className="mb-4">Chưa có cảnh báo nguyên liệu.</p>}
      </details>
      <fieldset className="mb-5">
        <legend className="mb-2 text-sm font-semibold">Trạng thái trên trang này</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {filters.map(([value,label]) => <button key={value} type="button" aria-pressed={filter===value}
            className={`flex min-h-14 items-center justify-between gap-2 rounded-xl border px-3 text-left text-sm font-bold ${filter===value ? "border-espresso bg-espresso text-white" : "border-[#ddcdbb] bg-white hover:border-espresso"}`}
            onClick={()=>setFilter(value)}>{label}
            <span className="text-xl tabular-nums">{value==="ALL" ? orders.length : orders.filter(o=>o.status===value).length}</span>
          </button>)}
        </div>
      </fieldset>
      {!orders.some(match) && <p role="status" className="rounded-xl bg-white p-5">
        {orders.length ? "Không có đơn ở trạng thái này trên trang hiện tại." : "Chưa có đơn cần xử lý trên trang này."}
      </p>}
      <div className="grid gap-4 md:grid-cols-2">
        {orders.map(order=><div key={order.id} hidden={!match(order)}><OrderCard order={order} token={token} refresh={refresh} /></div>)}
      </div>
      <nav aria-label="Trang hàng đợi" className="my-4 flex flex-wrap gap-2">
        {after>0 && <button className={secondary} onClick={()=>goTo(0)}>Về đầu hàng đợi</button>}
        {next!==null && <button className={secondary} onClick={()=>goTo(next)}>Xem các đơn tiếp theo</button>}
      </nav>
    </>}
    {admin && <div className="store-admin mt-10 space-y-8">
      <section id="operations" className="scroll-mt-6"><h2 className="text-xl font-bold">Đơn hàng và nhật ký</h2>
        <StoreOrders token={token} api={api} /><StoreAudit token={token} api={api} />
      </section>
      <section id="catalog" className="scroll-mt-6"><h2 className="text-xl font-bold">Danh mục và tài khoản</h2>
        <CatalogPanel token={token} api={api} /><MenuOptionPanel token={token} api={api} /><AccountDirectory token={token} api={api} />
      </section>
      <section id="sales" className="scroll-mt-6 space-y-4"><h2 className="text-xl font-bold">Kinh doanh</h2>
        <ReportPanel token={token} api={api} /><TransactionPanel token={token} api={api} />
        <PromotionPanel token={token} api={api} /><LoyaltyAdmin token={token} api={api} />
      </section>
    </div>}
  </>;
}

function StoreConsole() {
  const selected = useSearchParams().get("order");
  const orderId = selected !== null && /^[1-9]\d{0,9}$/.test(selected) && Number(selected) <= 2147483647
    ? Number(selected) : null;
  const auth=useMemo(()=>createAuthController(),[]);
  const {token,user}=useSyncExternalStore<Session>(auth.subscribe,auth.getState,auth.getServerSnapshot);
  useEffect(()=>{
    const update=(event:StorageEvent)=>{if (event.key==="brewlite_access_token" || event.key==="brewlite_user" || event.key===null) window.location.reload();};
    window.addEventListener("storage",update); return ()=>window.removeEventListener("storage",update);
  },[]);
  return <main className="mx-auto min-h-screen max-w-6xl bg-[#faf6f0] px-5 py-6 text-[#3d261d] sm:px-8">
    <Link href="/menu#account" className="mb-5 inline-flex min-h-10 items-center font-semibold underline">Tài khoản BrewLite</Link>
    {token && user && (user.role==="STAFF" || user.role==="ADMIN") ? <Queue key={`${user.id}-${orderId ?? "all"}`} token={token} role={user.role} orderId={orderId} />
      : <p>Đăng nhập bằng tài khoản nhân viên hoặc quản trị để mở hàng đợi.</p>}
  </main>;
}

export default function StorePage() {
  return <Suspense fallback={<p role="status">Đang mở quầy…</p>}><StoreConsole /></Suspense>;
}
