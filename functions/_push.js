/* Web Push without a payload: the phone's service worker shows a fixed reminder text, so nothing needs encrypting.
   Only the VAPID signature (ES256) is needed. The private key lives in the VAPID_PRIVATE secret. */
export const VAPID_PUBLIC = 'BE4ei6GQ3-pnIVsrpeKErCED2EpcW2S0eNhRf6brCo2fDhthlJYunAsa33WIUFMeXMSkGccEn87ZrDGiqI2q1vI';
// only the browsers' own push services are ever contacted
export const PUSH_HOST = /^https:\/\/([a-z0-9-]+\.)*(googleapis\.com|push\.services\.mozilla\.com|mozaws\.net|push\.apple\.com|notify\.windows\.com)\/.{1,500}$/i;
const b64u = u => btoa(String.fromCharCode(...u)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const te = new TextEncoder();
export async function vapidHeader(endpoint, privJson, pub = VAPID_PUBLIC) {
  const key = await crypto.subtle.importKey('jwk', JSON.parse(privJson), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const h = b64u(te.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const p = b64u(te.encode(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: 'https://family-expense-app-dt0.pages.dev' })));
  const sig = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, te.encode(h + '.' + p)));
  return `vapid t=${h}.${p}.${b64u(sig)}, k=${pub}`;
}
/* returns 'ok' | 'gone' (subscription no longer valid) | 'fail' */
export async function sendPush(endpoint, privJson) {
  try {
    const r = await fetch(endpoint, { method: 'POST', headers: { Authorization: await vapidHeader(endpoint, privJson), TTL: '43200', Urgency: 'high', 'Content-Length': '0' }, signal: AbortSignal.timeout(8000) });
    if (r.status === 404 || r.status === 410) return 'gone';
    return r.status >= 200 && r.status < 300 ? 'ok' : 'fail';
  } catch (e) { return 'fail'; }
}
