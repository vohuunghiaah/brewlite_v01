import type {CartSnapshot, CartWrite} from '../src/app/menu/cart-api';

const accounts = new Map<string,CartSnapshot>();
export const resetTestCarts = () => accounts.clear();
export function readTestCart(token:string) {
  return accounts.get(token) ?? {revision:0,items:[],warnings:[]};
}
export async function cartRequest(token:string,write?:CartWrite) {
  const current = readTestCart(token);
  if (!write) return current;
  if (write.revision!==current.revision) throw Error('Giỏ hàng đã thay đổi.');
  const result = {revision:current.revision+1,items:write.items,warnings:[]};
  accounts.set(token,result);
  return result;
}
// The payment response fixtures call this only when the tested order completed checkout from the active cart.
export function settleFixtureCart(token:string) {
  accounts.set(token,{revision:readTestCart(token).revision+1,items:[],warnings:[]});
}
