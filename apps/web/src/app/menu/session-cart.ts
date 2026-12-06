import {useEffect,useMemo,useSyncExternalStore} from 'react';
import {cartRequest,type CartSnapshot,type CartWrite} from './cart-api';

export interface CartItem {
  id?:string; key:string; productId:number; productName:string; basePrice:number;
  size:'SMALL'|'MEDIUM'|'LARGE'; toppings:string[]; note:string; unitPrice:number;
  quantity:number; subtotal:number; imageUrl?:string|null;
}

type Action = CartItem[] | ((previous:CartItem[]) => CartItem[]);
const empty:CartSnapshot = {revision:0,items:[],warnings:[]};
const guestKey = 'brewlite_guest_cart_v2';
const blank = {...empty,busy:false,error:''};
const serverSnapshot = () => blank;

function guest() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(guestKey) ?? 'null');
    if (saved && typeof saved.id==='string' && Array.isArray(saved.items)) {
      return saved as {id:string; items:CartItem[];owner?:number};
    }
  } catch { /* Storage unavailable in this browser. */ }
  return {id:crypto.randomUUID(),items:[] as CartItem[],owner:undefined as number|undefined};
}
function storeGuest(value:ReturnType<typeof guest> | null) {
  try {
    if (value?.items.length) sessionStorage.setItem(guestKey,JSON.stringify(value));
    else sessionStorage.removeItem(guestKey);
  } catch { /* The guest cart can still be used in memory. */ }
}

function createCartStore(token:string|null,userId?:number) {
  const listeners = new Set<()=>void>();
  let state = {...blank,busy:!!token};
  let pending:Promise<void> = Promise.resolve();
  let generation = 0;
  let confirmed = empty;
  let active = false;
  let ready = false;
  let finishWrites = false;
  let intent:CartWrite | undefined;
  function show(patch:Partial<typeof state>) {
    state = {...state,...patch};
    listeners.forEach(notify=>notify());
  }
  function accepted(value:CartSnapshot) {
    ready = true;
    confirmed = value;
    show({...value,error:'',busy:false});
  }
  function start() {
    const nonce = ++generation;
    active=true;
    ready=false;
    const staged = guest();
    // The earlier tab cart did not record an owner.
    try { sessionStorage.removeItem('brewlite_cart_v1'); } catch { /* optional storage */ }
    if (staged.owner && staged.owner!==userId) { staged.items=[]; storeGuest(null); }
    if (!token) { accepted({...empty,items:staged.items}); return; }
    show({busy:true,error:''});
    pending = (async()=>{
      let result = await cartRequest(token);
      if (!active || generation!==nonce) return;
      if (intent) {
        try { result = await cartRequest(token,intent); }
        catch (error) {
          if (error instanceof Error && 'status' in error && Number(error.status)<500) intent=undefined;
          throw error;
        }
        if (!active || generation!==nonce) return;
        intent=undefined;
      }
      if (staged.items.length) {
        storeGuest({...staged,owner:userId});
        const merged = new Map(result.items.map(item=>[item.key,item]));
        for (const item of staged.items) {
          const quantity = item.quantity+(merged.get(item.key)?.quantity ?? 0);
          merged.set(item.key,{...item,quantity,subtotal:item.unitPrice*quantity});
        }
        result = await cartRequest(token,{revision:result.revision,requestId:crypto.randomUUID(),guestImportId:staged.id,items:[...merged.values()]});
        if (!active || generation!==nonce) return;
        storeGuest(null);
      }
      accepted(result);
    })().catch(error=>{ if (active && generation===nonce) show({error:error.message,busy:false}); });
  }
  function update(action:Action) {
    if (!active || !ready || state.error) return;
    const next = typeof action==='function' ? action(state.items) : action;
    if (!token) {
      const staged = guest();
      storeGuest({...staged,items:next});
      accepted({...empty,items:next});
      return;
    }
    // Keep UI responsive while writes are serialized against the last acknowledged revision.
    show({items:next,busy:true});
    const nonce = generation;
    const previous = pending;
    pending = previous.then(async()=>{
      if (((!active || nonce!==generation) && !finishWrites) || state.error) return;
      const write = {revision:confirmed.revision,requestId:crypto.randomUUID(),items:next};
      intent=write;
      try {
        const value = await cartRequest(token,write);
        if ((!active || nonce!==generation) && !finishWrites) return;
        confirmed=value;
        intent=undefined;
        if (state.items===next) accepted(value);
      } catch (error) {
        if (!active || nonce!==generation) return;
        // A refresh reconciles uncertain writes. A stale revision requires reloading before another edit.
        if (error instanceof Error && 'status' in error && Number(error.status)<500) intent=undefined;
        show({...confirmed,busy:false,error:error instanceof Error?error.message:'Không lưu được giỏ.'});
      }
    });
  }
  return {
    canEdit:()=>ready && !state.error,
    get:()=>state,subscribe:(fn:()=>void)=>{listeners.add(fn);return ()=>{listeners.delete(fn);};},
    start,update,
    async refresh(){ await pending; if (active) start(); },
    signOut(){ finishWrites=true; storeGuest(null); },
    stop(){finishWrites=ready;active=false;generation++;},
    async flush() {
      await pending;
      if (!active || state.error || state.busy) throw Error(state.error || 'Giỏ hàng đang đồng bộ.');
      return confirmed.revision;
    },
  };
}

export function useSessionCart(token:string|null,userId?:number) {
  const store = useMemo(()=>createCartStore(token,userId),[token,userId]);
  useEffect(()=>{store.start();return ()=>store.stop();},[store]);
  const state = useSyncExternalStore(store.subscribe,store.get,serverSnapshot);
  return {canEdit:store.canEdit,items:state.items,update:store.update,flush:store.flush,refresh:store.refresh,signOut:store.signOut,busy:state.busy,
    notice:state.error || state.warnings.join(' '),error:state.error};
}
