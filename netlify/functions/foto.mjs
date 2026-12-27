// Lê a foto com o Gemini. A chave fica aqui no servidor; a foto não é guardada por esta função.
import { createHash, timingSafeEqual } from 'node:crypto';

const item = { type:'object', properties:{
  nome:{ type:'string', description:'Nome curto em português do Brasil, até 24 letras' },
  gramas:{ type:'number', description:'Peso estimado da porção visível, em gramas' },
  proteina_100g:{ type:'number', description:'Gramas de proteína em 100 g do alimento como está no prato' },
  fibra_100g:{ type:'number', description:'Gramas de fibra alimentar em 100 g do alimento como está no prato' },
  kcal_100g:{ type:'number', description:'Energia em kcal por 100 g do alimento como está no prato' },
}, required:['nome', 'gramas', 'proteina_100g', 'fibra_100g', 'kcal_100g'] };
const SCHEMA = { type:'object', properties:{ itens:{ type:'array', items:item } }, required:['itens'] };
const PROMPT = 'Identifique os alimentos e bebidas desta foto. Liste cada um separado, com o peso estimado da porção visível, usando talheres e o prato como escala. Considere o preparo (cozido, frito, cru) e comidas brasileiras. Use valores de tabelas de composição de alimentos, como a TACO. Não comente a escolha da pessoa. Se não houver comida, devolva a lista vazia.';
const same = (a, b) => { const h = s => createHash('sha256').update(String(s)).digest(); return timingSafeEqual(h(a), h(b)); };
const senhaDe = req => { try { return decodeURIComponent(req.headers.get('x-senha') ?? ''); } catch { return ''; } };
const fail = (status, erro) => Response.json({ erro }, { status });
const num = (v, max) => Number.isFinite(v) ? Math.round(Math.min(max, Math.max(0, v)) * 10) / 10 : 0;

export default async function handler(req) {
  const { SENHA_APP, GEMINI_API_KEY, MODELO_IA = 'gemini-3.5-flash-lite' } = process.env;
  if (req.method !== 'POST') return fail(405, 'Use POST.');
  if (!SENHA_APP || !GEMINI_API_KEY) return fail(500, 'Faltam SENHA_APP e GEMINI_API_KEY no Netlify.');
  if (!same(senhaDe(req), SENHA_APP)) return fail(401, 'Senha errada.');

  let body; try { body = await req.json(); } catch { return fail(400, 'Pedido inválido.'); }
  if (typeof body?.foto !== 'string' || body.foto.length > 4e6 || !/^[A-Za-z0-9+/]+=*$/.test(body.foto)) return fail(400, 'Pedido inválido.');

  let res;
  try {
    res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(MODELO_IA)}:generateContent`, {
      method:'POST', signal:AbortSignal.timeout(45000), headers:{ 'content-type':'application/json', 'x-goog-api-key':GEMINI_API_KEY },
      body:JSON.stringify({
        contents:[{ role:'user', parts:[{ inlineData:{ mimeType:'image/jpeg', data:body.foto } }, { text:PROMPT }] }],
        generationConfig:{ responseMimeType:'application/json', responseJsonSchema:SCHEMA, maxOutputTokens:4096, ...(!MODELO_IA.startsWith('gemini-2') && { thinkingConfig:{ thinkingLevel:'LOW' } }) },
      }) });
  } catch (e) { console.error('Gemini não respondeu:', e.name); return fail(504, 'A IA demorou demais. Tente de novo.'); }
  if (!res.ok) {
    console.error('Gemini', res.status, (await res.text()).slice(0, 500));
    return res.status === 429 ? fail(429, 'A cota grátis da IA acabou por agora. Tente mais tarde.') : fail(502, 'A IA recusou o pedido. Veja o registro da função no Netlify.');
  }
  try {
    const c = (await res.json()).candidates?.[0]; if (c?.finishReason !== 'STOP') throw new Error(`parou com ${c?.finishReason}`);
    const out = JSON.parse(c.content.parts.filter(p => p.text && !p.thought).map(p => p.text).join(''));
    return Response.json({ itens:out.itens.slice(0, 15).map(i => ({ nome:String(i.nome).slice(0, 40), gramas:Math.round(num(i.gramas, 2000)), p100:num(i.proteina_100g, 100), f100:num(i.fibra_100g, 100), k100:num(i.kcal_100g, 900) })).filter(i => i.gramas > 0) });
  } catch (e) { console.error('Resposta inesperada:', e.message); return fail(502, 'Não entendi a resposta da IA. Tente de novo.'); }
}
export const config = { path:'/api/foto' };
