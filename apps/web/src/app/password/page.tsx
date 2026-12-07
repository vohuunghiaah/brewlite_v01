"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { API_URL } from "../api-url";

export default function PasswordPage() {
  const [fragment,setFragment]=useState<string | null>(null);
  const [email,setEmail]=useState("");
  const [password,setPassword]=useState("");
  const [repeat,setRepeat]=useState("");
  const [busy,setBusy]=useState(false);
  const [done,setDone]=useState(false);
  const [message,setMessage]=useState("");
  useEffect(()=>{
    const read=()=>{setFragment(window.location.hash.slice(1));setDone(false);setMessage("");};
    const initial=window.setTimeout(read,0);
    window.addEventListener("hashchange",read);
    return ()=>{window.clearTimeout(initial);window.removeEventListener("hashchange",read);};
  },[]);
  async function submit(event: FormEvent) {
    event.preventDefault(); setMessage("");
    if (fragment && password!==repeat) {setMessage("Hai mật khẩu chưa khớp.");return;}
    setBusy(true);
    try {
      const response=await fetch(API_URL+(fragment?"/auth/reset-password":"/auth/forgot-password"),{
        method:"POST",headers:{"Content-Type":"application/json"},cache:"no-store",
        body:JSON.stringify(fragment?{token:fragment,password}:{email}),
      });
      if (!response.ok) {
        const data=await response.json();
        throw new Error(Array.isArray(data.message) ? "Kiểm tra lại email, liên kết hoặc mật khẩu." : data.message);
      }
      if (fragment) {
        window.history.replaceState(null,"",window.location.pathname);
        setPassword("");setRepeat("");
        localStorage.removeItem("brewlite_access_token");localStorage.removeItem("brewlite_user");
      }
      setDone(true);
    } catch (error) {setMessage(error instanceof Error ? error.message : "Chưa kết nối được cửa hàng.");}
    finally {setBusy(false);}
  }
  const input="mt-1 min-h-12 w-full rounded-xl border border-[#bda88d] bg-white px-4";
  return <main className="mx-auto max-w-md px-5 py-12 text-[#3d261d]">
    <Link href="/menu#account" className="underline">BrewLite · Tài khoản</Link>
    <h1 className="mb-4 mt-8 text-3xl font-bold">{fragment ? "Đặt mật khẩu mới" : "Khôi phục mật khẩu"}</h1>
    {fragment===null ? <p>Đang mở biểu mẫu…</p> : done ? <div role="status" className="space-y-4">
      <p>{fragment ? "Mật khẩu đã đổi. Vui lòng đăng nhập lại trên các thiết bị." : "Nếu email khớp với tài khoản, bạn sẽ nhận được liên kết khôi phục có hiệu lực 20 phút."}</p>
      <Link className="inline-flex min-h-11 items-center rounded-xl bg-[#503528] px-4 text-white" href="/menu#account">Về trang tài khoản</Link>
    </div> : <form onSubmit={submit} className="space-y-4">
      {fragment ? <><label className="block">Mật khẩu mới<input type="password" autoComplete="new-password" required minLength={6} className={input} value={password} onChange={e=>setPassword(e.target.value)}/></label>
        <label className="block">Nhập lại mật khẩu mới<input type="password" autoComplete="new-password" required className={input} value={repeat} onChange={e=>setRepeat(e.target.value)}/></label></>
        : <label className="block">Email đăng ký<input type="email" autoComplete="email" required className={input} value={email} onChange={e=>setEmail(e.target.value)}/></label>}
      {message && <p role="alert">{message}</p>}
      <button className="min-h-12 w-full rounded-xl bg-[#503528] px-4 font-semibold text-white disabled:opacity-50" disabled={busy}>
        {busy ? "Đang xử lý…" : fragment ? "Lưu mật khẩu mới" : "Gửi liên kết khôi phục"}
      </button>
    </form>}
  </main>;
}
