// Lê a foto com o Gemini. A chave fica aqui no servidor; a foto não é guardada por esta função.
import { fail, senhaOk } from '../senha.mjs';

const item = { type:'object', properties:{
  nome:{ type:'string', description:'Nome curto em português do Brasil, até 24 letras' },
  gramas:{ type:'number', description:'Peso estimado da porção visível, em gramas' },
  proteina_100g:{ type:'number', description:'Gramas de proteína em 100 g do alimento como está no prato' },
  fibra_100g:{ type:'number', description:'Gramas de fibra alimentar em 100 g do alimento como está no prato' },
  kcal_100g:{ type:'number', description:'Energia em kcal por 100 g do alimento como está no prato' },
}, required:['nome', 'gramas', 'proteina_100g', 'fibra_100g', 'kcal_100g'] };
const SCHEMA = { type:'object', properties:{ itens:{ type:'array', items:item } }, required:['itens'] };
const PROMPT = 'Identifique os alimentos e bebidas desta foto. Liste cada um separado, com o peso estimado da porção visível, usando talheres e o prato como escala. Considere o preparo (cozido, frito, cru) e comidas brasileiras. Use valores de tabelas de composição de alimentos, como a TACO. Não comente a escolha da pessoa. Se não houver comida, devolva a lista vazia.';
const num = (v, max) => Number.isFinite(v) ? Math.round(Math.min(max, Math.max(0, v)) * 10) / 10 : 0;

// Traduz a recusa do Google para algo que dê para resolver
function motivo(status, texto, modelo) {
  let e = {}; try { e = JSON.parse(texto).error ?? {}; } catch {}
  const tudo = `${e.message ?? ''} ${JSON.stringify(e.details ?? [])}`;
  if (status === 429) return 'A cota grátis da IA acabou por agora. Tente mais tarde.';
  if (status >= 500) return 'A IA do Google está sobrecarregada. Tente de novo daqui a pouco.';
  if (/VERIFICATION_REQUIRED/.test(tudo)) return 'O Google pede para verificar sua conta. Abra o Google AI Studio e siga o aviso.';
  if (/leaked|blocked/i.test(tudo)) return 'O Google bloqueou essa chave. Crie outra e troque GEMINI_API_KEY no Netlify.';
  if (status === 401 || /API_KEY_INVALID|API key not valid|API key expired/i.test(tudo)) return 'O Google não aceitou a chave. Copie de novo no Google AI Studio, troque GEMINI_API_KEY no Netlify e publique outra vez.';
  if (status === 404) return `O modelo ${modelo} não está disponível para essa chave.`;
  return `O Google recusou (${status}): ${String(e.message ?? 'sem explicação').slice(0, 220)}`;
}

export default async function handler(req) {
  const { SENHA_APP, GEMINI_API_KEY, MODELO_IA = 'gemini-3.5-flash-lite' } = process.env;
  if (req.method !== 'POST') return fail(405, 'Use POST.');
  const falta = Object.entries({ SENHA_APP, GEMINI_API_KEY }).filter(([, v]) => !v?.trim()).map(([k]) => k);
  if (falta.length) return fail(500, `O site no ar não recebeu ${falta.join(' nem ')}. Confira o valor em Production e publique de novo no Netlify.`);
  if (!senhaOk(req)) return fail(401, 'Senha errada.');

  let body; try { body = await req.json(); } catch { return fail(400, 'Pedido inválido.'); }
  if (typeof body?.foto !== 'string' || body.foto.length > 4e6 || !/^[A-Za-z0-9+/]+=*$/.test(body.foto)) return fail(400, 'Pedido inválido.');

  const pedido = JSON.stringify({
    contents:[{ role:'user', parts:[{ inlineData:{ mimeType:'image/jpeg', data:body.foto } }, { text:PROMPT }] }],
    generationConfig:{ responseMimeType:'application/json', responseJsonSchema:SCHEMA, maxOutputTokens:4096, ...(!MODELO_IA.startsWith('gemini-2') && { thinkingConfig:{ thinkingLevel:'LOW' } }) },
  });
  const prazo = AbortSignal.timeout(45000), chave = GEMINI_API_KEY.trim();
  let res;
  try {
    for (let n = 0; ; n++) {
      res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(MODELO_IA)}:generateContent`, {
        method:'POST', signal:prazo, headers:{ 'content-type':'application/json', 'x-goog-api-key':chave }, body:pedido });
      if (res.status < 500 || n === 2) break;
      await new Promise(r => setTimeout(r, 1500 * (n + 1)));   // sobrecarga costuma passar em segundos
    }
  } catch (e) { console.error('Gemini não respondeu:', e.name); return fail(504, 'A IA demorou demais. Tente de novo.'); }
  if (!res.ok) {
    const texto = (await res.text()).replaceAll(chave, '(chave)'); console.error('Gemini', res.status, texto.slice(0, 1000));
    return fail(res.status === 429 ? 429 : 502, motivo(res.status, texto, MODELO_IA));
  }
  try {
    const c = (await res.json()).candidates?.[0]; if (c?.finishReason !== 'STOP') throw new Error(`parou com ${c?.finishReason}`);
    const out = JSON.parse(c.content.parts.filter(p => p.text && !p.thought).map(p => p.text).join(''));
    return Response.json({ itens:out.itens.slice(0, 15).map(i => ({ nome:String(i.nome).slice(0, 40), gramas:Math.round(num(i.gramas, 2000)), p100:num(i.proteina_100g, 100), f100:num(i.fibra_100g, 100), k100:num(i.kcal_100g, 900) })).filter(i => i.gramas > 0) });
  } catch (e) { console.error('Resposta inesperada:', e.message); return fail(502, 'Não entendi a resposta da IA. Tente de novo.'); }
}
export const config = { path:'/api/foto' };
