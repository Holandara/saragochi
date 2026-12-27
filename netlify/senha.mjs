import { createHash, timingSafeEqual } from 'node:crypto';

export const fail = (status, erro) => Response.json({ erro }, { status, headers:{ 'cache-control':'no-store' } });
const same = (a, b) => { const h = s => createHash('sha256').update(String(s)).digest(); return timingSafeEqual(h(a), h(b)); };
export function senhaOk(req) {
  let s = ''; try { s = decodeURIComponent(req.headers.get('x-senha') ?? ''); } catch {}
  return same(s.trim(), process.env.SENHA_APP.trim());   // espaço colado sem querer não conta
}
