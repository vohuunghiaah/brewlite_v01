"use client";

import { useEffect, useState } from "react";
import { API_URL } from "../app/api-url";

type Entry = {id:string;kind:"EARN"|"REDEEM"|"RETURN"|"REVERSE"|"ADJUST";points:number;orderId:number|null;reason:string|null;createdAt:string};
type Wallet = {entries:Entry[];balance:string;rate:number;next:string|null};
const names = {EARN:"Tích từ đơn",REDEEM:"Đổi điểm",RETURN:"Trả điểm",REVERSE:"Thu hồi điểm đã tích",ADJUST:"Điều chỉnh"};
async function getWallet(token:string,before?:string) {
  const response = await fetch(API_URL+"/loyalty"+(before?"?before="+encodeURIComponent(before):""),{headers:{Authorization:"Bearer "+token},cache:"no-store"});
  if (!response.ok) throw new Error("Chưa tải được sổ điểm.");
  return await response.json() as Wallet;
}

export function LoyaltyWallet({token}:{token:string}) {
  const [wallet,setWallet]=useState<Wallet|null>(null);
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  const [revision,reload]=useState(0);
  useEffect(()=>{
    let active=true;
    void getWallet(token).then(data=>{if (active) {setWallet(data);setError("");}}).catch(()=>{if(active)setError("Chưa tải được sổ điểm.");});
    return ()=>{active=false;};
  },[token,revision]);
  async function more() {
    if(!wallet?.next || busy)return;
    setBusy(true);
    try {
      const data=await getWallet(token,wallet.next);
      setWallet({...wallet,entries:[...wallet.entries,...data.entries],next:data.next});setError("");
    } catch {setError("Chưa tải được lịch sử điểm.");}
    finally {setBusy(false);}
  }
  return <section aria-label="Sổ điểm BrewPoints" className="rounded-2xl border border-[#efe8df] bg-white p-4">
    <h3 className="font-bold">Điểm BrewPoints</h3>
    {error && <p role="alert">{error} <button className="underline" onClick={()=>reload(v=>v+1)}>Tải lại</button></p>}
    {wallet ? <>
      <p className="text-lg font-bold">{wallet.balance} điểm khả dụng</p>
      <p>{wallet.rate ? "Mỗi điểm đổi được "+wallet.rate.toLocaleString("vi-VN")+" đ trong giỏ hàng." : "Cửa hàng chưa mở đổi điểm."}</p>
      <details className="mt-2"><summary className="min-h-10 cursor-pointer">Lịch sử điểm</summary>
        {wallet.entries.length ? <ul>{wallet.entries.map(e=><li key={e.id} className="border-t py-2">
          {names[e.kind]}{e.orderId && " #"+e.orderId} · {e.points>0?"+":""}{e.points} điểm
          <small className="block">{new Date(e.createdAt).toLocaleString("vi-VN")}{e.reason && " · "+e.reason}</small>
        </li>)}</ul> : <p>Chưa có giao dịch điểm.</p>}
        {wallet.next && <button disabled={busy} className="min-h-11 underline" onClick={()=>void more()}>Xem thêm giao dịch điểm</button>}
      </details></> : !error && <p>Đang tải điểm…</p>}
  </section>;
}
