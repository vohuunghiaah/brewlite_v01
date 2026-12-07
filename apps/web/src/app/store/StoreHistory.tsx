"use client";

import OrderStatusLink from "../../components/OrderStatusLink";
import {useState,type FormEvent} from "react";
type Api=(token:string,path:string,init?:RequestInit)=>Promise<unknown>;
interface Props {token:string;api:Api}
type Order={id:number;orderCode:string|null;customerName:string;status:string;totalAmount:string;createdAt:string};
type Detail={order:Order & {pickupMethod:string;tableNumber:string|null;discount:string;refunded:string;canCancel:boolean;cancelReason:string|null};
  items:{id:number;productName:string;size:string;toppings:string[];quantity:number;unitPrice:string;subtotal:string}[]};
type Event={source:string;event_key:string;action:string;subject:string;actor_id:number|null;order_id:number|null;occurred_at:string};
type Results<T,C>={items:T[];next:C|null};
const states:Record<string,string>={PENDING:"Chờ thanh toán",PAID:"Đã thanh toán",PAYMENT_FAILED:"Thanh toán lỗi",PREPARING:"Đang pha",READY:"Chờ giao",COMPLETED:"Đã giao",CANCELLED:"Đã hủy",EXPIRED:"Hết hạn"};
const sources:Record<string,string>={ORDER:"Trạng thái đơn",SERVICE:"Pha chế và bàn giao",CANCEL:"Khách hủy đơn",ADMIN_CANCEL:"Quản trị hủy đơn",
  PAYMENT:"Thanh toán",REFUND_REQUEST:"Yêu cầu hoàn tiền",REFUND_RESULT:"Kết quả hoàn tiền",ROLE:"Phân quyền",PROFILE:"Hồ sơ",CATALOG:"Thực đơn",
  INGREDIENT:"Nguyên liệu",STOCK:"Phiếu kho",RECIPE:"Công thức",SUPPLIER:"Nhà cung cấp",PROMOTION:"Tạo ưu đãi",PROMOTION_END:"Dừng ưu đãi",POINTS:"Điểm thành viên",POINT_RATE:"Tỷ giá điểm"};
const actions:Record<string,string>={...states,CREATED:"Tạo",UPDATED:"Cập nhật",DELETED:"Xóa",PUBLISHED:"Công bố",RETIRED:"Ngừng áp dụng",
  ACCEPT:"Nhận đơn",START:"Bắt đầu pha",READY:"Sẵn sàng",HANDOVER:"Bàn giao",INCIDENT:"Báo sự cố",PICKUP_REJECTED:"Mã nhận sai",SUCCESS:"Thành công",
  FAILED:"Thất bại",QUEUED:"Chờ xử lý",CONFIRMED:"Đã xác nhận",DECLINED:"Đã từ chối",RECEIPT:"Nhập kho",ISSUE:"Xuất kho",WASTE:"Hao hụt",COUNT:"Kiểm kê"};
const panel="mt-4 rounded-xl border border-[#ddcdbb] bg-white p-4", field="mt-1 w-full min-h-11 rounded-lg border border-[#af9b8a] px-3";
const button="min-h-11 rounded-lg border border-[#af9b8a] px-4 font-semibold";
const date=(s:string)=>new Date(s).toLocaleString("vi-VN",{timeZone:"Asia/Ho_Chi_Minh"});
const money=(s:string)=>Number(s).toLocaleString("vi-VN")+" đ";

export function StoreAudit({token,api,orderId}:{orderId?:number}&Props) {
  const [filters,setFilters]=useState("");
  const [page,setPage]=useState<Results<Event,string>>();
  const [cursor,setCursor]=useState("");
  const [busy,setBusy]=useState(false),[error,setError]=useState("");
  async function load(query:string,next="") {
    setBusy(true);setError("");
    try {
      const p=new URLSearchParams(query);if (orderId) p.set("orderId",String(orderId));if(next) p.set("cursor",next);
      const result=await api(token,"/store/audit?"+p) as Results<Event,string>;
      setFilters(query);setCursor(next);setPage(result);
    } catch(e){setError(e instanceof Error ? e.message : "Chưa tải được nhật ký.");} finally{setBusy(false);}
  }
  function filter(e:FormEvent<HTMLFormElement>) {
    e.preventDefault();const p=new URLSearchParams();
    for (const [k,v] of new FormData(e.currentTarget)) if(String(v).trim()) p.set(k,String(v).trim());
    void load(p.toString());
  }
  return <details className={panel} onToggle={e=>{if(e.currentTarget.open && !page && !busy) void load("");}}>
    <summary className="cursor-pointer font-bold">{orderId ? "Diễn biến đơn hàng" : "Nhật ký vận hành"}</summary>
    <fieldset disabled={busy} className="mt-3"><form className="grid items-end gap-3 md:grid-cols-3" onSubmit={filter}>
      <label>Nghiệp vụ<select name="source" className={field}><option value="">Mọi nghiệp vụ</option>{Object.entries(sources).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
      <label>ID người thực hiện<input name="actorId" className={field} type="number" min={1} max={2147483647}/></label>
      {!orderId && <label>Mã đơn trong nhật ký<input name="orderId" className={field} type="number" min={1} max={2147483647}/></label>}
      <button className={button}>Lọc nhật ký</button>
    </form>
    {error && <p role="alert">{error}</p>}{busy && <p role="status">Đang tải nhật ký…</p>}
    {page && <ol className="mt-3 divide-y">{page.items.map(e=><li key={e.source+"/"+e.event_key} className="py-2">
      <strong>{sources[e.source]} · {actions[e.action] ?? e.action}</strong><br/>
      <small>{date(e.occurred_at)} · {e.actor_id ? "Tài khoản #"+e.actor_id : "Hệ thống"} · {e.order_id ? "Đơn #"+e.order_id+" · " : ""}{e.subject}</small>
    </li>)}</ol>}
    {page && !page.items.length && <p>Chưa có sự kiện phù hợp.</p>}
    <nav aria-label="Trang nhật ký" className="flex gap-2">{cursor && <button className={button} onClick={()=>void load(filters)}>Về đầu nhật ký</button>}
      {page?.next && <button className={button} onClick={()=>void load(filters,page.next!)}>Sự kiện trước đó</button>}</nav>
    </fieldset>
  </details>;
}

export function StoreOrders({token,api}:Props) {
  const [query,setQuery]=useState(""),[before,setBefore]=useState(0);
  const [page,setPage]=useState<Results<Order,number>>();
  const [detail,setDetail]=useState<Detail>(),[confirm,setConfirm]=useState(false);
  const [busy,setBusy]=useState(false),[message,setMessage]=useState("");
  async function run(work:()=>Promise<void>) {setBusy(true);setMessage("");try{await work();}catch(e){setMessage(e instanceof Error ? e.message : "Chưa tải được đơn.");}finally{setBusy(false);}}
  async function list(q:string,b=0) {const p=new URLSearchParams(q);if(b) p.set("before",String(b));
    const result=await api(token,"/store/orders?"+p) as Results<Order,number>;setPage(result);setQuery(q);setBefore(b);}
  async function show(id:number) {const d=await api(token,"/store/orders/"+id) as Detail;setDetail(d);setConfirm(false);}
  function search(e:FormEvent<HTMLFormElement>) {e.preventDefault();const p=new URLSearchParams();
    for(const [k,v] of new FormData(e.currentTarget)) if(String(v).trim()) p.set(k,String(v).trim());
    void run(async()=>{await list(p.toString());setDetail(undefined);});}
  function cancel(e:FormEvent<HTMLFormElement>) {
    e.preventDefault();if(!detail) return;
    if(!confirm){setConfirm(true);return;}
    const reason=String(new FormData(e.currentTarget).get("reason")||"").trim(),id=detail.order.id;
    void run(async()=>{const result=await api(token,"/store/orders/"+id+"/cancel",{method:"POST",body:JSON.stringify({reason})}) as {status:string};
      await show(id);await list(query,before);setMessage(result.status==="EXPIRED" ? "Đơn đã hết hạn." : "Đã hủy đơn.");});
  }
  return <details className={panel} onToggle={e=>{if(e.currentTarget.open && !page && !busy) void run(()=>list(""));}}>
    <summary className="cursor-pointer font-bold">Tra cứu và quản lý đơn hàng</summary>
    <fieldset disabled={busy} className="mt-3"><form className="grid items-end gap-3 md:grid-cols-3" onSubmit={search}>
      <label>Mã đơn hoặc tên khách<input className={field} name="q" maxLength={100}/></label>
      <label>Trạng thái đơn<select className={field} name="status"><option value="">Mọi trạng thái</option>{Object.entries(states).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
      <button className={button}>Tìm đơn</button></form>
      <p role="status" className="my-2">{busy ? "Đang tải…" : message}</p>
      {page && <ul className="divide-y">{page.items.map(o=><li key={o.id}>
        <button className="min-h-11 text-left" onClick={()=>void run(()=>show(o.id))}>Đơn #{o.id} · {o.customerName} · {states[o.status] ?? o.status} · {money(o.totalAmount)}</button></li>)}</ul>}
      {page && !page.items.length && <p>Không tìm thấy đơn.</p>}
      <nav aria-label="Trang đơn hàng" className="flex gap-2">{before>0 && <button className={button} onClick={()=>void run(async()=>{await list(query);setDetail(undefined);})}>Về đầu danh sách đơn</button>}
        {page?.next && <button className={button} onClick={()=>void run(async()=>{await list(query,page.next!);setDetail(undefined);})}>Đơn trước đó</button>}</nav>
      {detail && <section aria-label="Chi tiết đơn quản trị" className="mt-4 grid gap-2 border-t pt-4">
        <h2 className="text-xl font-bold">Đơn #{detail.order.id}</h2>
        <p>{date(detail.order.createdAt)} · {states[detail.order.status] ?? detail.order.status} · {detail.order.pickupMethod==="AT_TABLE" ? "Bàn "+detail.order.tableNumber : "Tại quầy"}</p>
        <ul>{detail.items.map(i=><li key={i.id}>{i.quantity} × {i.productName} · {i.size} {i.toppings.join(", ")} · {money(i.subtotal)}</li>)}</ul>
        <p>Tổng đơn {money(detail.order.totalAmount)} · Giảm {money(detail.order.discount)} · Đã hoàn {money(detail.order.refunded)}</p>
        <OrderStatusLink id={detail.order.id} status={detail.order.status} />
        {detail.order.cancelReason && <p>Lý do hủy · {detail.order.cancelReason}</p>}
        {detail.order.canCancel && <form className="grid max-w-lg gap-2" onSubmit={cancel}>
          <label>Lý do hủy đơn<input className={field} name="reason" required maxLength={250} onChange={()=>setConfirm(false)}/></label>
          <button className={button}>{confirm ? "Xác nhận hủy đơn" : "Hủy đơn chưa thu tiền"}</button></form>}
        <StoreAudit key={detail.order.id+detail.order.status} token={token} api={api} orderId={detail.order.id}/>
      </section>}
    </fieldset>
  </details>;
}
