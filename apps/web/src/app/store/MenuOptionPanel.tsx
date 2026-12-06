"use client";

import {useState,type FormEvent} from "react";
type Option = {id:number;kind:"SIZE"|"TOPPING";code:string;label:string;price:number;active:boolean;revision:number};
type Api = (token:string,path:string,init?:RequestInit)=>Promise<unknown>;
const field = "mt-1 w-full min-h-11 rounded-lg border border-[#af9b8a] bg-white px-3";
export function MenuOptionPanel({token,api}:{token:string;api:Api}) {
  const [options,setOptions]=useState<Option[]>();
  const [id,setId]=useState(0);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  const selected=options?.find(o=>o.id===id);
  async function load() {setOptions(await api(token,"/catalog/options") as Option[]);}
  const report=(e:unknown)=>setMessage(e instanceof Error ? e.message : "Chưa lưu được tùy chọn.");
  async function save(e:FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f=new FormData(e.currentTarget);
    const input={label:String(f.get("label")||"").trim(),active:f.has("active"),price:Number(f.get("price")),
      ...(selected && {expectedVersion:selected.revision})};
    setBusy(true);setMessage("");
    try {
      const result=await api(token,selected ? "/catalog/options/"+id : "/catalog/toppings",{
        method:selected ? "PUT" : "POST",body:JSON.stringify(input)}) as Option;
      await load();setId(result.id);setMessage("Đã lưu tùy chọn.");
    } catch(error){report(error);} finally{setBusy(false);}
  }
  return <details className="mt-4 rounded-xl border border-[#ddcdbb] bg-white p-4"
    onToggle={e=>{if(e.currentTarget.open && !options) void load().catch(report);}}>
    <summary className="cursor-pointer font-bold">Size, topping và phụ thu</summary>
    <p role="status" className="my-2">{message}</p>
    <button className="min-h-11 underline" disabled={busy} onClick={()=>void load().then(()=>setMessage("Đã tải lại tùy chọn.")).catch(report)}>Tải lại tùy chọn</button>
    {options && <fieldset disabled={busy} className="grid max-w-xl gap-3">
      <label>Chọn size hoặc topping<select className={field} value={id} onChange={e=>setId(Number(e.target.value))}>
        <option value={0}>Tạo topping mới</option>
        {(["SIZE","TOPPING"] as const).map(kind=><optgroup key={kind} label={kind==="SIZE" ? "Size" : "Topping"}>
          {options.filter(o=>o.kind===kind).map(o=><option key={o.id} value={o.id}>{o.label}{o.active ? "" : " (ngừng bán)"}</option>)}</optgroup>)}
      </select></label>
      <form key={id+"/"+selected?.revision} onSubmit={save} className="grid gap-3">
        <label>Tên tùy chọn<input name="label" className={field} required maxLength={80} defaultValue={selected?.label} readOnly={selected?.kind==="TOPPING"}/></label>
        <label>Phụ thu (đ)<input name="price" type="number" className={field} min={0} max={999999} required defaultValue={selected?.price ?? 0}/></label>
        <label><input name="active" type="checkbox" defaultChecked={selected?.active ?? false}/> Hiển thị khi khách chọn món</label>
        <button className="min-h-11 rounded-lg bg-[#503528] px-4 font-semibold text-white">Lưu tùy chọn</button>
      </form>
    </fieldset>}
  </details>;
}
