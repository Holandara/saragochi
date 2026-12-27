// Guarda o histórico no Netlify Blobs. A página manda o que tem, recebe tudo junto; a miniatura de cada refeição fica à parte.
import { getStore } from '@netlify/blobs';
import { ID, juntar, limpar } from '../../src/app/juntar.mjs';
import { fail, senhaOk } from '../senha.mjs';

const CHAVE = 'historico', FOTO = /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/;
const semCache = { 'cache-control':'no-store' };

async function historico(req, loja) {
  let meu; try { meu = limpar(await req.json()); } catch { return fail(400, 'Pedido inválido.'); }
  for (let n = 0; n < 5; n++) {
    const salvo = await loja.getWithMetadata(CHAVE, { type:'json' }), antes = limpar(salvo?.data), depois = juntar(antes, meu);
    if (!salvo || JSON.stringify(antes) !== JSON.stringify(depois)) {
      // Só grava se ninguém gravou no meio; senão lê de novo e junta outra vez
      const { modified } = await loja.setJSON(CHAVE, depois, salvo ? { onlyIfMatch:salvo.etag } : { onlyIfNew:true });
      if (!modified) { await new Promise(r => setTimeout(r, 100 * (n + 1))); continue; }
      const vivas = new Set(depois.refeicoes.map(r => r.id));
      await Promise.all(Object.keys(depois.apagadas).filter(id => !(id in antes.apagadas) && !vivas.has(id)).map(id => loja.delete('fotos/' + id)));
    }
    return Response.json(depois, { headers:semCache });
  }
  return fail(503, 'O Netlify está ocupado. Tente de novo.');
}

export default async function handler(req) {
  if (!process.env.SENHA_APP?.trim()) return fail(500, 'O site no ar não recebeu SENHA_APP. Publique de novo no Netlify.');
  if (!senhaOk(req)) return fail(401, 'Senha errada.');
  const loja = getStore({ name:'saragochi', consistency:'strong' }), id = new URL(req.url).searchParams.get('foto');
  try {
    if (id === null) return req.method === 'POST' ? await historico(req, loja) : fail(405, 'Use POST.');
    if (!ID.test(id)) return fail(400, 'Pedido inválido.');
    if (req.method === 'GET') { const foto = await loja.get('fotos/' + id); return foto ? new Response(foto, { headers:{ ...semCache, 'content-type':'text/plain' } }) : fail(404, 'Sem foto.'); }
    if (req.method !== 'PUT') return fail(405, 'Use GET ou PUT.');
    const foto = await req.text(); if (foto.length > 100000 || !FOTO.test(foto)) return fail(400, 'Foto inválida.');
    await loja.set('fotos/' + id, foto); return Response.json({ ok:true }, { headers:semCache });
  } catch (e) { console.error('Blobs:', e.message); return fail(502, 'Não consegui usar o armazenamento do Netlify.'); }
}
export const config = { path:'/api/dados' };
