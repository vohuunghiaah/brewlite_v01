"use client";

import {useState} from "react";
import type {FormEvent} from "react";
export type Supplier={id:number;code:string;name:string;contact:string;active:boolean;revision:number};
type Props={suppliers:Supplier[];save:(id:number,body:object)=>Promise<void>};
export function SupplierPanel({suppliers,save}:Props) {
  const [id,select]=useState(0);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  const row=suppliers.find(s=>s.id===id);
  async function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();const form=event.currentTarget;
    const input=Object.fromEntries(new FormData(form));
    setBusy(true);setMessage("");
    try {
      const common={name:String(input.name),contact:String(input.contact)};
      await save(id,row?{...common,revision:row.revision,active:input.active==="on"}:{...common,code:input.code});
      if(!id)form.reset();setMessage("Đã lưu nhà cung cấp.");
    }catch(e){setMessage(e instanceof Error?e.message:"Chưa lưu được nhà cung cấp.");}
    finally{setBusy(false);}
  }
  const field="block min-h-11 w-full rounded-lg border border-stone-300 bg-white px-3";
  return <details className="rounded-xl border border-stone-300 bg-white p-4">
    <summary className="min-h-11 cursor-pointer font-bold">Quản lý nhà cung cấp</summary>
    <label>Nhà cung cấp cần sửa<select className={field} value={id} onChange={e=>{select(Number(e.target.value));setMessage("");}}>
      <option value={0}>Thêm nhà cung cấp</option>
      {suppliers.map(s=><option value={s.id} key={s.id}>{s.code} · {s.name}{s.active?"":" (ngừng giao)"}</option>)}
    </select></label>
    <form key={id+"-"+(row?.revision ?? 0)} onSubmit={submit} className="mt-3 grid gap-3 sm:grid-cols-2">
      {!row && <label>Mã nhà cung cấp<input className={field} name="code" maxLength={36} required/></label>}
      <label>Tên nhà cung cấp<input className={field} name="name" maxLength={150} defaultValue={row?.name} required/></label>
      <label>Thông tin liên hệ<input className={field} name="contact" maxLength={180} defaultValue={row?.contact}/></label>
      {row && <label className="self-center"><input type="checkbox" name="active" defaultChecked={row.active}/> Đang giao hàng</label>}
      <button className="min-h-11 rounded-lg bg-espresso px-3 font-semibold text-white" disabled={busy}>Lưu nhà cung cấp</button>
    </form><p role="status">{message}</p>
  </details>;
}
