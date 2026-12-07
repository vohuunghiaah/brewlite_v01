"use client";

import { useState, type FormEvent } from "react";
import { API_URL } from "../app/api-url";

interface Profile { name:string; phone:string; revision:number }
export default function CustomerProfile({ token }: {token:string}) {
  const [profile,setProfile]=useState<Profile | null>(null);
  const [open,setOpen]=useState(false);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  async function load() {
    setBusy(true);setMessage("");
    try {
      const res=await fetch(API_URL+"/account/profile",{headers:{Authorization:"Bearer "+token},cache:"no-store"});
      if (!res.ok) throw Error();
      setProfile(await res.json());
    } catch { setMessage("Chưa tải được hồ sơ."); }
    finally {setBusy(false);}
  }
  async function save(e: FormEvent) {
    e.preventDefault(); if (!profile) return;
    setBusy(true);setMessage("");
    try {
      const res=await fetch(API_URL+"/account/profile",{method:"PUT",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},
        body:JSON.stringify({name:profile.name,phone:profile.phone,revision:profile.revision})});
      const data=await res.json();
      if (!res.ok) throw new Error(Array.isArray(data.message) ? "Kiểm tra tên và số điện thoại." : data.message);
      setProfile(data);setMessage("Đã lưu hồ sơ.");
    } catch (error) {setMessage(error instanceof Error?error.message:"Chưa lưu được hồ sơ.");}
    finally {setBusy(false);}
  }
  return <section className="mx-auto my-4 max-w-lg rounded-xl border border-[#ddcdbb] bg-white p-4 text-[#3d261d]">
    <button type="button" className="min-h-11 font-semibold underline" aria-expanded={open} onClick={()=>{
      setOpen(!open); if (!open) void load();
    }}>Thông tin liên hệ</button>
    {open && <><form onSubmit={save} className="grid gap-3">
      {profile && <><label>Tên nhận đồ uống<input className="block min-h-11 w-full rounded-lg border px-3" maxLength={100} autoComplete="name" value={profile.name} onChange={e=>setProfile({...profile,name:e.target.value})}/></label>
        <label>Số điện thoại liên hệ<input type="tel" className="block min-h-11 w-full rounded-lg border px-3" autoComplete="tel" maxLength={20} value={profile.phone} onChange={e=>setProfile({...profile,phone:e.target.value})}/></label>
        <button disabled={busy} className="min-h-11 rounded-lg bg-[#503528] px-4 font-semibold text-white">Lưu hồ sơ</button></>}
      <button type="button" disabled={busy} className="min-h-11 underline" onClick={()=>void load()}>Tải lại hồ sơ</button>
    </form><p role="status">{busy ? "Đang xử lý…" : message}</p></>}
  </section>;
}
