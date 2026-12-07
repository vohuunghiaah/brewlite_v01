const slot = userId => 'brewlite_checkout_intent_'+userId;
const volatile = new Map();

function read(userId) {
  let saved = volatile.get(userId);
  if (!saved) {
    try { saved = JSON.parse(sessionStorage.getItem(slot(userId)) ?? 'null'); } catch { /* storage disabled */ }
  }
  return saved;
}

export function forgetCheckout(userId) {
  volatile.delete(userId);
  try { sessionStorage.removeItem(slot(userId)); } catch { /* storage disabled */ }
}

export async function checkoutIntent(userId,payload) {
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
  const fingerprint = Array.from(digest,b=>b.toString(16).padStart(2,'0')).join('');
  const current = read(userId);
  if (current?.fingerprint===fingerprint) return current;
  const intent = {fingerprint,key:crypto.randomUUID(),session:crypto.randomUUID()};
  volatile.set(userId,intent);
  try { sessionStorage.setItem(slot(userId),JSON.stringify(intent)); } catch { /* tab-local fallback */ }
  return intent;
}

export function rememberedCheckoutKey(userId) { return read(userId)?.key; }
