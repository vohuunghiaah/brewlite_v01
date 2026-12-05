"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { API_URL } from "../app/api-url";

type Ingredient = {id:number;name:string;unit:string;active:boolean};
type Item = {ingredientId:number; quantity:string};
type Recipe = {id:number;version:number;product_id:number|null;product_name:string|null;size:string|null;topping:string|null;items:Item[]};
type Catalog = {products:{id:number;name:string}[]; toppings:string[]; versions:Recipe[]};
type Preview = {complete:boolean; capacity:string; cost:string|null};
const sizes = {SMALL:"S", MEDIUM:"M", LARGE:"L"};
const field = "mt-1 block w-full rounded-lg border border-stone-300 bg-white px-3 py-2";
const button = "rounded-lg bg-espresso px-4 py-2 text-sm font-semibold text-white disabled:opacity-50";

export default function RecipePanel({token, ingredients}:{token:string;ingredients:Ingredient[]}) {
  const [catalog,setCatalog] = useState<Catalog>();
  const [target,setTarget] = useState("");
  const [size,setSize] = useState("SMALL");
  const [revision,reload] = useState(0);
  const [error,setError] = useState("");
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState("");
  const [preview,setPreview] = useState<Preview>();
  const call = useCallback(async (url:string,init?:RequestInit) => {
    const res = await fetch(API_URL+url,{...init,cache:"no-store",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token}});
    const data = await res.json();
    if (!res.ok) throw new Error(Array.isArray(data.message) ? data.message.join(". ") : data.message ?? "Không thể tải công thức.");
    return data;
  },[token]);
  useEffect(()=>{
    const abort = new AbortController();
    Promise.all(["/products","/inventory/recipes","/inventory/recipes/toppings"].map(url=>call(url,{signal:abort.signal})))
      .then(([products,versions,toppings])=>{if (!abort.signal.aborted) setCatalog({products,versions,toppings});})
      .catch(e=>{if (!abort.signal.aborted) setError(e.message);});
    return ()=>abort.abort();
  },[call,revision]);

  const productId = target.startsWith("p:") ? Number(target.slice(2)) : null;
  const topping = target.startsWith("t:") ? target.slice(2) : null;
  const versions = catalog?.versions.filter(r => topping ? r.topping===topping : r.product_id===productId && r.size===size) ?? [];
  const current = versions[0];

  async function publish(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const items = ingredients.filter(i=>i.active && data.get("ingredient-"+i.id))
      .map(i=>({ingredientId:i.id,quantity:String(data.get("ingredient-"+i.id))}));
    if (!items.length) {setError("Nhập định mức cho ít nhất một nguyên liệu.");return;}
    setBusy(true);setError("");setMessage("");
    try {
      const next = await call("/inventory/recipes",{method:"POST",body:JSON.stringify({
        ...(productId ? {productId,size} : {topping}),items,previousVersion:current?.version ?? 0,
      })});
      setCatalog(prev=>prev ? {...prev, versions:[{...next,items}, ...prev.versions]} : prev);
      setMessage("Đã lưu phiên bản "+next.version+".");setPreview(undefined);
    } catch(e) {setError(e instanceof Error?e.message:"Không thể lưu công thức.");}
    finally {setBusy(false);}
  }

  async function check(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setBusy(true);setError("");setPreview(undefined);
    try {
      setPreview(await call("/inventory/recipes/preview",{method:"POST",body:JSON.stringify({
        items:[{productId,size,quantity:1,toppings:data.getAll("topping")}],
      })}));
    } catch(e) {setError(e instanceof Error?e.message:"Không thể kiểm tra định mức.");}
    finally {setBusy(false);}
  }
  return <details className="rounded-xl border border-cream-dark bg-white p-4">
    <summary className="cursor-pointer text-lg font-bold">Công thức pha chế</summary>
    {error && <p role="alert" className="mt-3 text-red-800">{error} <button type="button" className="underline" onClick={()=>{setError("");reload(r=>r+1);}}>Tải lại</button></p>}
    {message && <p role="status" className="mt-3 text-emerald-800">{message}</p>}
    {catalog ? <div className="mt-4 space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <label>Món hoặc topping<select className={field} value={target} disabled={busy} onChange={e=>{setTarget(e.target.value);setMessage("");setPreview(undefined);}}>
          <option value="">Chọn món hoặc topping</option>
          <optgroup label="Món">{catalog.products.map(p=><option key={p.id} value={"p:"+p.id}>{p.name}</option>)}</optgroup>
          <optgroup label="Topping">{catalog.toppings.map(t=><option key={t} value={"t:"+t}>{t}</option>)}</optgroup>
        </select></label>
        {productId && <label>Kích cỡ<select className={field} disabled={busy} value={size} onChange={e=>{setSize(e.target.value);setMessage("");setPreview(undefined);}}>
          {Object.entries(sizes).map(([value,label])=><option key={value} value={value}>{label}</option>)}
        </select></label>}
      </div>
      {target && <form key={target+size+current?.id} onSubmit={publish}>
        <fieldset disabled={busy} className="space-y-2">
          <legend className="font-bold">Định mức cho một phần</legend>
          <p className="text-sm">Để trống nguyên liệu không dùng.</p>
          <div className="grid gap-3 sm:grid-cols-2">{ingredients.filter(i=>i.active).map(i=><label key={i.id}>
            {i.name} ({i.unit==="piece"?"cái":i.unit})<input inputMode="decimal" className={field} name={"ingredient-"+i.id}
              defaultValue={current?.items.find(line=>line.ingredientId===i.id)?.quantity ?? ""}/></label>)}</div>
          <button className={button} disabled={!ingredients.some(i=>i.active)}>Lưu phiên bản {(current?.version ?? 0)+1}</button>
        </fieldset>
      </form>}
      {versions.length>0 && <details><summary className="cursor-pointer font-semibold">Các phiên bản đã lưu ({versions.length})</summary>
        <ul className="space-y-2 py-2">{versions.map(r=><li key={r.id}><strong>Phiên bản {r.version}</strong> · {r.items.map(l=>{
          const i = ingredients.find(i=>i.id===l.ingredientId);
          return (i?.name ?? l.ingredientId)+" "+l.quantity+" "+(i?.unit==="piece"?"cái":i?.unit ?? "");
        }).join(", ")}</li>)}</ul></details>}
      {productId && <form onSubmit={check} onChange={()=>setPreview(undefined)} className="space-y-3 border-t border-cream-dark pt-3">
        <fieldset disabled={busy} className="flex flex-wrap gap-3"><legend className="font-bold">Topping cho lần kiểm tra</legend>
          {catalog.toppings.map(t=><label key={t}><input type="checkbox" name="topping" value={t}/> {t}</label>)}
        </fieldset>
        <button disabled={busy} className={button}>Kiểm tra khả năng pha</button>
        {preview && <p role="status">{preview.complete ? `Có thể pha ${preview.capacity} phần. Giá vốn một phần ${preview.cost} đ.` : "Thiếu công thức cho món hoặc topping đã chọn."}</p>}
      </form>}
    </div> : !error && <p role="status" className="mt-3">Đang tải công thức…</p>}
  </details>;
}
