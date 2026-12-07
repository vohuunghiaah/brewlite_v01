"use client";

import { useState, type FormEvent } from "react";
type Role = "ADMIN" | "STAFF" | "CUSTOMER";
type Summary = {id:number; email:string; name:string; role:Role};
type Detail = {account:Summary & {phone:string; revision:number}; history:{
  id:string; kind:"ROLE"|"PROFILE"; actor_id:number; occurred_at:string; previous_role:Role; role:Role; name_changed:boolean; phone_changed:boolean
}[]};
type Filters = {q:string;role:string};
type Api = (token:string,path:string,init?:RequestInit)=>Promise<unknown>;
const roles:Record<Role,string> = {CUSTOMER:"Khách hàng",STAFF:"Nhân viên",ADMIN:"Quản trị viên"};
const field = "mt-1 w-full min-h-11 rounded-lg border border-[#af9b8a] bg-white px-3";
const button = "min-h-11 rounded-lg border border-[#af9b8a] px-4 font-semibold";

export function AccountDirectory({token,api}:{token:string;api:Api}) {
  const [filters,setFilters] = useState<Filters>({q:"",role:""});
  const [page,setPage] = useState<{accounts:Summary[];next:number|null}>();
  const [after,setAfter] = useState(0);
  const [detail,setDetail] = useState<Detail>();
  const [newRole,setNewRole] = useState<Role>("CUSTOMER");
  const [confirm,setConfirm] = useState(false);
  const [message,setMessage] = useState("");
  const [busy,setBusy] = useState(false);
  async function run(work:()=>Promise<void>) {
    setBusy(true);setMessage("");
    try {await work();} catch(error) {setMessage(error instanceof Error ? error.message : "Chưa tải được tài khoản.");}
    finally {setBusy(false);}
  }
  async function list(f:Filters,cursor:number) {
    const params = new URLSearchParams({...f,after:String(cursor)});
    const results = await api(token,"/store/accounts?"+params) as {accounts:Summary[];next:number|null};
    setPage(results);setFilters(f);setAfter(cursor);
  }
  async function open(id:number) {
    const value = await api(token,"/store/accounts/"+id) as Detail;
    setDetail(value);setNewRole(value.account.role);setConfirm(false);
  }
  function search(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    void run(async()=>{await list({q:String(values.get("q")||""),role:String(values.get("role")||"")},0);setDetail(undefined);});
  }
  function saveProfile(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();if (!detail) return;
    const f = new FormData(event.currentTarget);
    const {id,revision} = detail.account;
    void run(async()=>{
      await api(token,"/store/accounts/"+id+"/profile",{method:"PUT",body:JSON.stringify({name:f.get("name"),phone:f.get("phone"),revision})});
      await open(id);await list(filters,after);setMessage("Đã lưu hồ sơ.");
    });
  }
  function saveRole(event:FormEvent) {
    event.preventDefault();if (!detail) return;
    if (!confirm) {setConfirm(true);return;}
    const {id,email,role} = detail.account;
    void run(async()=>{
      await api(token,"/store/accounts/role",{method:"POST",body:JSON.stringify({email,role:newRole,expectedRole:role})});
      await open(id);await list(filters,after);setMessage("Đã lưu vai trò.");
    });
  }
  return <details className="mt-5 rounded-xl border border-[#ddcdbb] bg-white p-4"
    onToggle={e=>{if(e.currentTarget.open && !page && !busy) void run(()=>list(filters,0));}}>
    <summary className="cursor-pointer font-bold">Nhân viên và khách hàng</summary>
    <fieldset disabled={busy} className="mt-4 min-w-0">
      <form onSubmit={search} className="grid items-end gap-3 md:grid-cols-[1fr_12rem_auto]">
        <label>Tên hoặc email<input name="q" className={field} maxLength={254}/></label>
        <label>Lọc theo vai trò<select className={field} name="role"><option value="">Mọi vai trò</option>
          {Object.entries(roles).map(([key,name])=><option key={key} value={key}>{name}</option>)}</select></label>
        <button className={button}>Tìm tài khoản</button>
      </form>
      <p role="status" className="mt-2">{busy ? "Đang tải…" : message}</p>
      {page && <ul className="divide-y">{page.accounts.map(a=><li key={a.id}>
        <button className="min-h-11 w-full break-words py-2 text-left" onClick={()=>void run(()=>open(a.id))}>
          <strong>{a.name || a.email}</strong> · {roles[a.role]} {a.name && <small>· {a.email}</small>}
        </button></li>)}</ul>}
      {page && !page.accounts.length && <p>Không tìm thấy tài khoản.</p>}
      <nav aria-label="Trang danh bạ" className="flex gap-2">{after>0 && <button className={button} onClick={()=>void run(async()=>{await list(filters,0);setDetail(undefined);})}>Về đầu danh bạ</button>}
        {page?.next!=null && <button className={button} onClick={()=>void run(async()=>{await list(filters,page.next!);setDetail(undefined);})}>Xem thêm tài khoản</button>}</nav>
      {detail && <section aria-label="Chi tiết tài khoản" className="mt-5 grid gap-4 border-t pt-4">
        <h2 className="break-all text-lg font-bold">{detail.account.email}</h2>
        <button className={button} onClick={()=>void run(()=>open(detail.account.id))}>Tải lại tài khoản</button>
        <form className="grid gap-3 md:grid-cols-2" key={detail.account.id+"/"+detail.account.revision} onSubmit={saveProfile}>
          <label>Tên liên hệ<input name="name" className={field} defaultValue={detail.account.name} maxLength={100}/></label>
          <label>Điện thoại liên hệ<input type="tel" name="phone" className={field} defaultValue={detail.account.phone} maxLength={20}/></label>
          <button className={button}>Lưu hồ sơ tài khoản</button>
        </form>
        <form className="grid gap-3 md:grid-cols-2 md:items-end" onSubmit={saveRole}>
          <label>Vai trò tài khoản<select className={field} value={newRole} onChange={e=>{setNewRole(e.target.value as Role);setConfirm(false);}}>
            {Object.entries(roles).map(([key,name])=><option key={key} value={key}>{name}</option>)}</select></label>
          <button className={button} disabled={newRole===detail.account.role}>{confirm ? "Xác nhận đổi quyền" : "Đổi vai trò"}</button>
        </form>
        <div><h3 className="font-semibold">Lịch sử quản trị tài khoản</h3>
          {!detail.history.length && <p>Chưa có thay đổi quản trị.</p>}
          <ul>{detail.history.map(h=><li key={h.kind+h.id} className="mt-2">
            {new Date(h.occurred_at).toLocaleString("vi-VN",{timeZone:"Asia/Ho_Chi_Minh"})} · Tài khoản #{h.actor_id} · {h.kind==="ROLE"
              ? roles[h.previous_role]+" → "+roles[h.role] : "Cập nhật "+[h.name_changed && "tên",h.phone_changed && "điện thoại"].filter(Boolean).join(", ")}
          </li>)}</ul></div>
      </section>}
    </fieldset>
  </details>;
}
