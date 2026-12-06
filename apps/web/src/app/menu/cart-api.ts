import { API_URL } from '../api-url';
import type {CartItem} from './session-cart';

export type CartSnapshot = {revision:number;items:CartItem[];warnings:string[]};
export type CartWrite = {revision:number;requestId:string;guestImportId?:string;items:CartItem[]};

export async function cartRequest(token:string, write?:CartWrite):Promise<CartSnapshot> {
  const body = write ? {...write,items:write.items.map(({productId,size,toppings,note,quantity}) =>
    ({productId,size,toppings,note,quantity}))} : undefined;
  const res = await fetch(API_URL+'/cart',{method:write?'PUT':'GET',cache:'no-store',
    headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body)});
  const data = await res.json();
  if (!res.ok) {
    const error = new Error(Array.isArray(data.message) ? data.message.join('. ') : data.message ?? 'Không thể truy cập giỏ hàng.');
    throw Object.assign(error,{status:res.status});
  }
  if (!Number.isInteger(data.revision) || !Array.isArray(data.items) || !Array.isArray(data.warnings)) throw new Error('Phản hồi giỏ hàng không hợp lệ.');
  return data;
}
