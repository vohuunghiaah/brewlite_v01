"use client";

import { useRef,useState } from "react";
import type {FormEvent} from "react";
type Row={id:number;orderId:number;status:string;method:string;amount:string;orderStatus:string;refundStatus:string|null;refundReason:string|null;refundActorId:number|null};
type Page={items:Row[];next:number|null};
type Props={token:string;api:(token:string,path:string,init?:RequestInit)=>Promise<Page>};
const labels:Record<string,string>={QUEUED:"Chờ đối soát",CONFIRMED:"Đã hoàn",DECLINED:"Cổng từ chối",SUCCESS:"Đã thu",FAILED:"Thất bại",PENDING:"Chờ thanh toán",REFUNDED:"Đã hoàn",REFUND_PENDING:"Chờ hoàn"};
const button="min-h-11 rounded-lg border border-[#af9b8a] px-3 font-semibold disabled:opacity-50";
const field="min-h-11 rounded-lg border border-[#af9b8a] px-3";
export function TransactionPanel({token,api}:Props) {
  const [result,setResult]=useState<Page|null>(null);
  const [filter,setFilter]=useState("");
  const [message,setMessage]=useState("");
  const [busy,setBusy]=useState(false);
  const [selected,select]=useState<number|null>(null);
  const attempt=useRef<{signature:string;id:string}|null>(null);

  async function query(order:string,before?:number) {
    const params=new URLSearchParams();
    if(order) params.set("orderId",order);
    if(before) params.set("before",String(before));
    const page=await api(token,"/store/transactions?"+params);
    setResult(prev=>before && prev?{items:[...prev.items,...page.items],next:page.next}:page);
  }
  async function search(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();setBusy(true);setMessage("");select(null);
    const order=String(new FormData(event.currentTarget).get("orderId")||"");
    setFilter(order);
    try{await query(order);}catch(e){setResult(null);setMessage(e instanceof Error?e.message:"Chưa tải được giao dịch.");}
    finally{setBusy(false);}
  }
  async function refund(event:FormEvent<HTMLFormElement>,row:Row) {
    event.preventDefault();const reason=String(new FormData(event.currentTarget).get("reason")).trim();
    const signature=JSON.stringify([row.id,reason]);
    if(attempt.current?.signature!==signature)attempt.current={signature,id:crypto.randomUUID()};
    setBusy(true);
    try {
      await api(token,"/store/transactions/"+row.id+"/refund",{method:"POST",body:JSON.stringify({requestId:attempt.current.id,reason})});
      attempt.current=null;select(null);await query(filter);setMessage("Đã ghi nhận yêu cầu hoàn tiền.");
    }catch(e){setMessage(e instanceof Error?e.message:"Chưa xác nhận được yêu cầu.");}
    finally{setBusy(false);}
  }
  async function more() {
    if(!result?.next)return;
    setBusy(true);
    try{await query(filter,result.next);}catch{setMessage("Chưa tải được các giao dịch tiếp theo.");}
    finally{setBusy(false);}
  }
  return <details className="rounded-xl border border-[#ddcebf] bg-white p-4"><summary className="min-h-11 cursor-pointer font-bold">Giao dịch và hoàn tiền</summary>
    <form onSubmit={search} className="flex flex-wrap items-end gap-2"><label className="grid">Số đơn (tùy chọn)
      <input className={field} type="number" min="1" max="2147483647" name="orderId"/></label>
      <button className={button} disabled={busy}>Tra giao dịch</button></form>
    <p role="status">{message}</p>
    {result && (!result.items.length ? <p>Không tìm thấy giao dịch.</p> : <ul>{result.items.map(row=><li key={row.id} className="border-t py-3">
      <strong>Giao dịch #{row.id} · Đơn #{row.orderId}</strong>
      <p>{Number(row.amount).toLocaleString("vi-VN")} đ · {row.method} · {labels[row.status] ?? row.status}</p>
      {row.refundStatus && <p>Yêu cầu hoàn tiền · {labels[row.refundStatus]} · Quản trị #{row.refundActorId} · {row.refundReason}</p>}
      {row.status==="SUCCESS" && ["PAID","COMPLETED"].includes(row.orderStatus) && (!row.refundStatus || row.refundStatus==="DECLINED") &&
        (selected===row.id ? <form onSubmit={e=>void refund(e,row)} className="flex flex-wrap items-end gap-2">
          <label className="grid">Lý do hoàn tiền<input autoFocus className={field} name="reason" maxLength={250} required/></label>
          <button className={button} disabled={busy}>Xác nhận hoàn {Number(row.amount).toLocaleString("vi-VN")} đ</button>
          <button type="button" className={button} disabled={busy} onClick={()=>select(null)}>Quay lại</button>
        </form> : <button className={button} disabled={busy} onClick={()=>{select(row.id);setMessage("");}}>Hoàn toàn bộ giao dịch #{row.id}</button>)}
    </li>)}</ul>)}
    {result?.next && <button className={button} disabled={busy} onClick={()=>void more()}>Xem giao dịch tiếp theo</button>}
  </details>;
}
