"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import {SupplierPanel,type Supplier} from "./SupplierPanel";
import RecipePanel from "./RecipePanel";
import { API_URL } from "../app/api-url";

type Unit = "g" | "ml" | "piece";
type Ingredient = {
  lot_tracked:boolean; id: number; name: string; unit: Unit; active: boolean; on_hand: string;
  reserved: string; available: string; unit_cost: string; low_stock: string; needs_restock: boolean;
};
type Lot = {id:string;code:string;expiresOn:string;on_hand:string;reserved:string;unavailable:boolean};
type Movement = { lot_code?:string; allocations?:{code:string;quantity:string}[]; supplier_name?:string; invoice_reference?:string; id: string; kind: keyof typeof labels; delta: string; balance: string; reason: string; created_at: string };
const labels = { RECEIPT: "Nhập kho", ISSUE: "Xuất kho", WASTE: "Hư hỏng", COUNT: "Kiểm kê" };
const units = { g: "g", ml: "ml", piece: "cái" };
const field = "block w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-base";
const submit = "rounded-lg bg-espresso px-4 py-2 font-semibold text-white disabled:opacity-50";

export default function InventoryPanel({ token }: { token: string }) {
  const [rows, setRows] = useState<Ingredient[]>([]);
  const [suppliers,setSuppliers] = useState<Supplier[]>([]);
  const [selected, select] = useState(0);
  const [entries, setEntries] = useState<Movement[]>([]);
  const [lots,setLots]=useState<Lot[]>([]);
  const [kind, setKind] = useState<keyof typeof labels>("RECEIPT");
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const intent = useRef<{ payload: string; key: string } | null>(null);
  const active = rows.find(row => row.id === selected);

  const request = useCallback(async (path: string, init: RequestInit = {}) => {
    const response = await fetch(API_URL + "/inventory" + path, {
      ...init, cache: "no-store", headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
    });
    const data = await response.json();
    if (!response.ok) {
      const message = Array.isArray(data.message) ? data.message.join(". ") : data.message;
      throw new Error(message || "Không thể truy cập kho nguyên liệu.");
    }
    return data;
  }, [token]);

  useEffect(() => {
    const abort = new AbortController();
    Promise.all([
      request("/ingredients", { signal: abort.signal }),
      request("/suppliers", { signal: abort.signal }),
      selected ? request(`/ingredients/${selected}/movements`, { signal: abort.signal }) : Promise.resolve([]),
      selected ? request(`/ingredients/${selected}/lots`,{signal:abort.signal}) : Promise.resolve([]),
    ]).then(([list, supplierList, history,lotList]) => {
      if (!abort.signal.aborted) { setRows(list); setSuppliers(supplierList); setEntries(history); setLots(lotList); setLoading(false); }
    }).catch(err => {
      if (!abort.signal.aborted) { setRows([]); setEntries([]); setError(err.message); setLoading(false); }
    });
    return () => abort.abort();
  }, [request, revision, selected]);

  function refresh(id: number) {
    setError(""); setLoading(true); select(id); setRevision(r => r + 1);
  }

  async function save(event: FormEvent<HTMLFormElement>, movement: boolean) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const input = Object.fromEntries(new FormData(form).entries());
    setError(""); setNotice(""); setBusy(true);
    try {
      let id = selected;
      if (movement) {
        const payload = JSON.stringify([selected, input]);
        if (intent.current?.payload !== payload) intent.current = { payload, key: crypto.randomUUID() };
        await request(`/ingredients/${selected}/movements`, {
          method: "POST", body: JSON.stringify({ ...input, supplierId:input.supplierId ? Number(input.supplierId) : undefined, invoiceReference:input.invoiceReference || undefined, requestId: intent.current.key }),
        });
        intent.current = null;
        form.reset(); setKind("RECEIPT");
        setNotice("Đã ghi phiếu kho.");
      } else {
        const body = {...input, lotTracked:active?.lot_tracked || input.lotTracked==="on", ...(selected && {active:input.active==="on"})};
        const row = await request(selected ? "/ingredients/" + selected : "/ingredients", {
          method: selected ? "PATCH" : "POST", body: JSON.stringify(body),
        });
        id = row.id; setNotice("Đã lưu nguyên liệu.");
      }
      refresh(id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể ghi nhận thay đổi.");
    } finally { setBusy(false); }
  }

  return (
    <section className="mx-auto mb-12 max-w-4xl space-y-5 px-4" aria-labelledby="stock-title">
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-cream-dark pt-6">
        <h2 id="stock-title" className="text-2xl font-bold text-espresso">Kho nguyên liệu</h2>
        <button type="button" className={submit} disabled={busy} onClick={() => refresh(0)}>Thêm nguyên liệu</button>
      </div>
      {error && <p role="alert" className="text-red-800">{error} <button type="button" className="underline" onClick={() => refresh(selected)}>Tải lại</button></p>}
      {notice && <p role="status" className="text-emerald-800">{notice}</p>}
      {loading ? <p role="status">Đang tải kho…</p> : <>
        {rows.length > 0 ? <div className="overflow-x-auto"><table className="w-full text-left text-sm">
          <thead><tr>{["Nguyên liệu", "Thực tồn", "Khả dụng", "Giá vốn/đơn vị", "Trạng thái"].map(label => <th key={label} className="p-2">{label}</th>)}</tr></thead>
          <tbody>{rows.map(row => <tr key={row.id} className="border-t border-cream-dark">
            <td className="p-2"><button type="button" disabled={busy} onClick={() => refresh(row.id)} className="font-bold underline">{row.name}</button></td>
            <td className="p-2">{row.on_hand} {units[row.unit]}</td><td className="p-2">{row.available} {units[row.unit]}</td>
            <td className="p-2">{row.unit_cost} đ</td><td className="p-2">{!row.active ? "Ngừng dùng" : row.needs_restock ? "Cần nhập" : "Đủ kho"}</td>
          </tr>)}</tbody>
        </table></div> : !error && <p>Kho chưa có nguyên liệu.</p>}
        <form key={active?.id ?? "new"} onSubmit={e => save(e, false)} className="rounded-xl border border-cream-dark bg-white p-4">
          <fieldset disabled={busy} className="grid gap-3 sm:grid-cols-2">
            <legend className="mb-3 font-bold">{active ? "Thông tin " + active.name : "Nguyên liệu mới"}</legend>
            <label>Tên nguyên liệu<input className={field} name="name" defaultValue={active?.name} maxLength={120} required /></label>
            {active ? <p>Đơn vị cơ sở · {units[active.unit]}</p> : <label>Đơn vị cơ sở<select className={field} name="unit">{Object.entries(units).map(([v,label]) => <option key={v} value={v}>{label}</option>)}</select></label>}
            <label><input type="checkbox" name="lotTracked" defaultChecked={active?.lot_tracked} disabled={active?.lot_tracked || Number(active?.on_hand ?? 0)>0}/> Theo dõi lô và hạn dùng</label>
            <label>Ngưỡng cảnh báo<input className={field} name="lowStock" defaultValue={active?.low_stock ?? "0"} inputMode="decimal" required /></label>
            {active && <label className="self-center"><input type="checkbox" name="active" defaultChecked={active.active} /> Đang sử dụng</label>}
            <button className={submit} disabled={busy}>Lưu nguyên liệu</button>
          </fieldset>
        </form>
        {active && <>
          {active.active && <form key={active.id} onSubmit={e => save(e, true)} className="rounded-xl border border-cream-dark bg-white p-4">
            <fieldset disabled={busy} className="grid gap-3 sm:grid-cols-2">
              <legend className="mb-3 font-bold">Ghi phiếu · {active.name}</legend>
              <label>Loại phiếu<select className={field} name="kind" value={kind} onChange={e => setKind(e.target.value as keyof typeof labels)}>{Object.entries(labels).map(([v,label]) => <option key={v} value={v}>{label}</option>)}</select></label>
              {active.lot_tracked && (kind==="RECEIPT" ? <>
                <label>Mã lô nhập<input className={field} name="lotCode" maxLength={80} required/></label>
                <label>Hạn dùng của lô<input className={field} name="expiresOn" type="date" required/></label>
              </> : <label>Lô ghi phiếu<select name="lotCode" className={field} required defaultValue="">
                <option value="">Chọn lô</option>{lots.map(l=><option key={l.id} value={l.code}>{l.code} · {l.expiresOn} · còn {l.on_hand} {units[active.unit]}</option>)}
              </select></label>)}
              <label>Đơn vị phiếu<select className={field} name="unit">{(active.unit === "g" ? ["g","kg"] : active.unit === "ml" ? ["ml","l"] : ["piece"]).map(u => <option key={u} value={u}>{u === "piece" ? "cái" : u}</option>)}</select></label>
              <label>{kind === "COUNT" ? "Số lượng đếm thực tế" : "Số lượng"}<input className={field} name="quantity" inputMode="decimal" required /></label>
              {kind === "RECEIPT" && <>
                <label>Tổng giá nhập (đ)<input className={field} name="receiptCost" inputMode="decimal" required /></label>
                <label>Nhà cung cấp của phiếu<select className={field} name="supplierId"><option value="">Chưa ghi nhà cung cấp</option>
                  {suppliers.filter(s=>s.active).map(s=><option key={s.id} value={s.id}>{s.code} · {s.name}</option>)}</select></label>
                <label>Số chứng từ nhà cung cấp<input className={field} name="invoiceReference" maxLength={80}/></label>
              </>}
              <label>Lý do<input className={field} name="reason" maxLength={250} required /></label>
              <button className={submit} disabled={busy}>Ghi phiếu kho</button>
            </fieldset>
          </form>}
          {active.lot_tracked && <section aria-label="Tồn kho theo lô"><h3 className="font-bold">Tồn kho theo lô</h3>
            {lots.length ? <ul>{lots.map(l=><li key={l.id}>{l.code} · Hạn {l.expiresOn} · Tồn {l.on_hand} {units[active.unit]} · Giữ {l.reserved}
              {l.unavailable && " · Không dùng cho đơn mới"}</li>)}</ul> : <p>Chưa có lô nhập.</p>}</section>}
          <h3 className="font-bold">Lịch sử gần nhất · {active.name}</h3>
          {entries.length ? <ul className="divide-y divide-cream-dark">{entries.map(m => <li className="py-2 text-sm" key={m.id}>
            <strong>{labels[m.kind]}</strong> · {m.delta} {units[active.unit]} · Tồn sau phiếu {m.balance} {units[active.unit]}<br/>
            {new Date(m.created_at).toLocaleString("vi-VN")} · {m.reason}{m.supplier_name && " · "+m.supplier_name}{m.invoice_reference && " · "+m.invoice_reference}
            {m.lot_code && " · Lô "+m.lot_code}{m.allocations?.map(a=><span key={a.code}> · Lô {a.code} ({a.quantity} {units[active.unit]})</span>)}
          </li>)}</ul> : <p>Chưa có phiếu kho.</p>}
        </>}
      </>}
      <SupplierPanel suppliers={suppliers} save={async (id,body)=>{
        await request(id ? "/suppliers/"+id : "/suppliers",{method:id?"PUT":"POST",body:JSON.stringify(body)});
        setSuppliers(await request("/suppliers"));
      }}/>
      {!loading && !error && <RecipePanel token={token} ingredients={rows} />}
    </section>
  );
}
