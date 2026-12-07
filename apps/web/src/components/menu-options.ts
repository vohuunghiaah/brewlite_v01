import { useEffect, useState } from "react";
import { API_URL } from "../app/api-url";

export type SizeCode = "SMALL" | "MEDIUM" | "LARGE";
export type MenuOptions = {
  sizes: {id:SizeCode;label:string;name:string;surcharge:number}[];
  toppings: {id:string;name:string;price:number}[];
};
const empty: MenuOptions = {sizes:[],toppings:[]};
export const originalOptions: MenuOptions = {
  sizes:[
    {id:"SMALL",label:"S",name:"Nhỏ (S)",surcharge:0},{id:"MEDIUM",label:"M",name:"Vừa (M)",surcharge:5000},
    {id:"LARGE",label:"L",name:"Lớn (L)",surcharge:10000},
  ],
  toppings:[
    {id:"cheese",name:"Kem cheese",price:10000},{id:"pearl",name:"Trân châu trắng",price:8000},
    {id:"peach",name:"Thạch đào",price:8000},{id:"caramel",name:"Sốt caramel",price:6000},
    {id:"jelly",name:"Thạch sương sáo",price:6000},
  ],
};
type Row = {kind:"SIZE"|"TOPPING";code:string;label:string;price:number};
export function useMenuOptions(live:boolean, products: unknown) {
  const [options,setOptions] = useState<MenuOptions>(empty);
  const [failed,setFailed] = useState(false);
  useEffect(()=>{
    if (!live) return;
    const controller=new AbortController();
    async function refresh() {
      try {
        const response=await fetch(API_URL+"/menu-options",{cache:"no-store",signal:controller.signal});
        if (!response.ok) throw new Error();
        const rows:Row[]=await response.json();
        if (controller.signal.aborted) return;
        setOptions({sizes:rows.filter(r=>r.kind==="SIZE").map(r=>({id:r.code as SizeCode,label:r.code[0],name:r.label,surcharge:r.price})),
          toppings:rows.filter(r=>r.kind==="TOPPING").map(r=>({id:r.code,name:r.label,price:r.price}))});
        setFailed(false);
      } catch {if (!controller.signal.aborted) {setOptions(empty);setFailed(true);}}
    }
    void refresh();
    window.addEventListener("focus",refresh);
    return ()=>{controller.abort();window.removeEventListener("focus",refresh);};
  },[live,products]);
  return {options:live ? options : originalOptions,failed:live && failed};
}
export function configuredPrice(base:number, size:SizeCode, toppings:string[], options:MenuOptions):number|null {
  const selected=options.sizes.find(s=>s.id===size);
  if (!selected) return null;
  let total=base+selected.surcharge;
  for (const name of toppings) {
    const option=options.toppings.find(t=>t.name===name);
    if (!option) return null;
    total+=option.price;
  }
  return total;
}
