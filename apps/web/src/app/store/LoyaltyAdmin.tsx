"use client";

import { useRef, useState } from "react";
import type { FormEvent } from "react";
type Props={token:string;api:(token:string,path:string,init?:RequestInit)=>Promise<{revision:number;rate:number}>};
const field="min-h-11 w-full rounded-lg border border-[#af9b8a] px-3";
const button="min-h-11 rounded-lg bg-[#503528] px-4 font-semibold text-white disabled:opacity-50";
export function LoyaltyAdmin({token,api}:Props) {
  const [policy,setPolicy]=useState<{revision:number;rate:number}|null>(null);
  const [message,setMessage]=useState("");
  const [busy,setBusy]=useState(false);
  const attempt=useRef<{signature:string;id:string}|null>(null);
  async function load() {
    try {setPolicy(await api(token,"/loyalty"));}catch {setMessage("Chưa tải được tỷ lệ đổi điểm.");}
  }
  async function submit(event:FormEvent<HTMLFormElement>,mode:"rate"|"adjust") {
    event.preventDefault();
    const form=event.currentTarget;
    const data=new FormData(form);
    setBusy(true);setMessage("");
    try {
      if(mode==="rate") {
        const next=await api(token,"/loyalty/rate",{method:"POST",body:JSON.stringify({rate:Number(data.get("rate")),revision:policy?.revision})});
        setPolicy(next);setMessage("Đã lưu tỷ lệ đổi điểm.");
      } else {
        const change={email:String(data.get("email")).trim(),points:Number(data.get("points")),reason:String(data.get("reason")).trim()};
        const signature=JSON.stringify(change);
        if (attempt.current?.signature!==signature) attempt.current={signature,id:crypto.randomUUID()};
        await api(token,"/loyalty/adjust",{method:"POST",body:JSON.stringify({...change,requestId:attempt.current.id})});
        form.reset();attempt.current=null;setMessage("Đã ghi điều chỉnh điểm.");
      }
    }catch(e){setMessage(e instanceof Error?e.message:"Chưa lưu được thay đổi.");}
    finally{setBusy(false);}
  }
  return <details className="rounded-xl border border-[#ddcebf] bg-white p-4" onToggle={e=>{if(e.currentTarget.open) void load();}}>
    <summary className="min-h-11 cursor-pointer font-bold">Quản lý BrewPoints</summary>
    {policy && <form key={policy.revision} onSubmit={e=>void submit(e,"rate")} className="grid gap-2 sm:grid-cols-2">
      <label>Đồng cho mỗi điểm (0 để tắt)<input className={field} type="number" name="rate" min="0" max="1000000" required defaultValue={policy.rate}/></label>
      <button className={button} disabled={busy}>Lưu tỷ lệ</button>
    </form>}
    <form onSubmit={e=>void submit(e,"adjust")} className="mt-4 grid gap-2 sm:grid-cols-2">
      <label>Email tài khoản nhận điều chỉnh<input className={field} name="email" type="email" required/></label>
      <label>Số điểm cộng hoặc trừ<input className={field} name="points" type="number" min="-1000000" max="1000000" required/></label>
      <label>Lý do điều chỉnh<input className={field} name="reason" maxLength={250} required/></label>
      <button className={button} disabled={busy}>Ghi điều chỉnh</button>
    </form><p role="status">{message}</p>
  </details>;
}
