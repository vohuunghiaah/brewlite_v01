"use client";

import { useState, type FormEvent } from "react";
import type { Product } from "../../components/MenuScreen";

interface Category { id: number; name: string; active: boolean; revision: number }
interface Change { id: string; entity: string; actor_id: number | null; before_value: Item | null; after_value: Item | null; created_at: string }
interface Item { name?: string; label?: string; price?: number }
type Api = (token: string, path: string, init?: RequestInit) => Promise<unknown>;
const field = "mt-1 min-h-11 w-full rounded-lg border border-[#af9b8a] bg-white px-3";
const button = "min-h-11 rounded-lg bg-[#503528] px-4 font-semibold text-white disabled:opacity-50";

export function CatalogPanel({token, api}: {token: string; api: Api}) {
  const [data,setData] = useState<{categories:Category[];products:Product[];changes:Change[]}>();
  const [categoryId,setCategoryId] = useState(0);
  const [productId,setProductId] = useState(0);
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState("");
  const category = data?.categories.find(item=>item.id===categoryId);
  const product = data?.products.find(item=>item.id===productId);

  async function load() {
    const [categories,products,changes] = await Promise.all([
      api(token,"/catalog/categories"),api(token,"/products"),api(token,"/catalog/changes"),
    ]);
    setData({categories:categories as Category[],products:products as Product[],changes:changes as Change[]});
  }
  const report = (error: unknown) => setMessage(error instanceof Error ? error.message : "Chưa tải được danh mục.");
  async function save(event: FormEvent<HTMLFormElement>, kind: "categories" | "products") {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const text = (key: string) => String(form.get(key) ?? "").trim();
    const current = kind==="categories" ? category : product;
    const details = kind==="categories"
      ? {name:text("name"), ...(category && {active:form.has("active"),expectedVersion:category.revision})}
      : {name:text("name"),description:text("description"),price:Number(text("price")),categoryId:Number(text("category")),
          imageUrl:text("imageUrl") || null,isAvailable:form.has("available"),...(product && {expectedVersion:product.version})};
    setBusy(true); setMessage("");
    try {
      const saved = await api(token,"/catalog/"+kind+(current ? "/"+current.id : ""),
        {method:current ? "PUT" : "POST",body:JSON.stringify(details)}) as {id:number};
      await load();
      if (kind==="categories") setCategoryId(saved.id); else setProductId(saved.id);
      setMessage(kind==="categories" ? "Đã lưu nhóm món." : "Đã lưu món.");
    } catch (error) { report(error); }
    finally {setBusy(false);}
  }
  return <details className="mt-4 rounded-xl border border-[#ddcdbb] bg-white p-4"
    onToggle={e=>{if(e.currentTarget.open && !data) void load().catch(report);}}>
    <summary className="cursor-pointer font-bold">Thực đơn và giá bán</summary>
    <button type="button" className="my-3 min-h-11 underline" disabled={busy} onClick={()=>void load().then(()=>setMessage("Đã tải lại danh mục.")).catch(report)}>Tải lại danh mục</button>
    {message && <p role="status" className="mb-3">{message}</p>}
    {data && <div className="grid gap-6 lg:grid-cols-2">
      <fieldset disabled={busy} className="min-w-0"><legend className="font-semibold">Nhóm món</legend>
        <label>Chọn nhóm để sửa<select className={field} value={categoryId} onChange={e=>setCategoryId(Number(e.target.value))}>
          <option value={0}>Tạo nhóm mới</option>{data.categories.map(c=><option key={c.id} value={c.id}>{c.name}{c.active ? "" : " (đã ẩn)"}</option>)}
        </select></label>
        <form className="mt-3 grid gap-3" key={[categoryId,category?.revision].join("/")} onSubmit={e=>void save(e,"categories")}>
          <label>Tên nhóm món<input name="name" className={field} maxLength={100} defaultValue={category?.name} required /></label>
          {category && <label><input type="checkbox" name="active" defaultChecked={category.active} /> Sử dụng nhóm món</label>}
          <button className={button}>Lưu nhóm món</button>
        </form>
      </fieldset>
      <fieldset disabled={busy} className="min-w-0"><legend className="font-semibold">Món và giá bán</legend>
        <label>Chọn món để sửa<select className={field} value={productId} onChange={e=>setProductId(Number(e.target.value))}>
          <option value={0}>Tạo món mới</option>{data.products.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
        </select></label>
        <form className="mt-3 grid gap-3" key={[productId,product?.version].join("/")} onSubmit={e=>void save(e,"products")}>
          <label>Tên món<input name="name" className={field} maxLength={150} defaultValue={product?.name} required /></label>
          <label>Nhóm của món<select name="category" className={field} defaultValue={product?.categoryId ?? ""} required>
            <option value="">Chọn nhóm món</option>{data.categories.filter(c=>c.active).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}
          </select></label>
          <label>Giá bán (đ)<input type="number" name="price" className={field} min={1} max={99999999} step={1} defaultValue={product ? Number(product.price) : ""} required /></label>
          <label>Mô tả<textarea name="description" className={field} maxLength={4000} defaultValue={product?.description ?? ""} /></label>
          <label>Đường dẫn ảnh<input type="url" name="imageUrl" className={field} maxLength={500} defaultValue={product?.imageUrl ?? ""} /></label>
          <label><input name="available" type="checkbox" defaultChecked={product?.isAvailable ?? false} /> Cho phép đặt khi đủ nguyên liệu</label>
          <button className={button}>Lưu món</button>
        </form>
      </fieldset>
      <details className="lg:col-span-2"><summary className="cursor-pointer font-semibold">Lịch sử thay đổi gần đây</summary>
        <ol className="mt-2 divide-y">{data.changes.map(c=><li key={c.id} className="py-2">
          {new Date(c.created_at).toLocaleString("vi-VN",{timeZone:"Asia/Ho_Chi_Minh"})} · {c.actor_id ? "Tài khoản #"+c.actor_id : "Hệ thống"} · {c.after_value?.name ?? c.after_value?.label ?? c.before_value?.name ?? c.before_value?.label}
          {c.before_value?.name && c.after_value && c.before_value.name!==c.after_value.name && " (trước đây "+c.before_value.name+")"}
          {c.before_value?.price!==c.after_value?.price && " · "+[c.before_value?.price,c.after_value?.price].filter(v=>v!=null).map(v=>Number(v).toLocaleString("vi-VN")+" đ").join(" → ")}
        </li>)}</ol>
      </details>
    </div>}
  </details>;
}
