// Regras para juntar dois históricos. A página e a função do Netlify usam este mesmo arquivo.
const ehNum = Number.isFinite, texto = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '');
const objeto = (v) => (v && typeof v === 'object' ? v : {});
export const ID = /^[\w-]{1,64}$/;

const limparItem = (i) => ({
  nome: texto(i.nome, 80), g: i.g, p100: i.p100, f100: i.f100, ...(ehNum(i.k100) && { k100: i.k100 }), ...(i.manual === true && { manual: true }),
});
const itemOk = (i) => i && typeof i.nome === 'string' && [i.g, i.p100, i.f100].every(ehNum);
const atividadeOk = (a) => a && [a.passos, a.agua, a.pausas, a.foco].every(ehNum);

// Deixa só o que conhecemos, sempre na mesma ordem. A foto vai à parte
export function limpar(x) {
  x = objeto(x);
  const metas = objeto(x.metas), g = objeto(x.gatinho), t = objeto(g.treino);
  return {
    refeicoes: (Array.isArray(x.refeicoes) ? x.refeicoes : [])
      .filter((r) => r && typeof r.id === 'string' && ID.test(r.id) && ehNum(r.t) && Array.isArray(r.itens) && r.itens.every(itemOk))
      .map((r) => ({ id: r.id, t: r.t, m: ehNum(r.m) ? r.m : r.t, itens: r.itens.map(limparItem), ...(r.nuvem === true && { nuvem: true }) })),
    apagadas: Object.fromEntries(Object.entries(objeto(x.apagadas)).filter(([id, m]) => ID.test(id) && ehNum(m))),
    treinos: (Array.isArray(x.treinos) ? x.treinos : []).filter(Number.isInteger),
    atividades: Object.fromEntries(Object.entries(objeto(x.atividades)).filter(([d, a]) => /^\d{1,6}$/.test(d) && atividadeOk(a))
      .map(([d, a]) => [d, { passos: a.passos, agua: a.agua, pausas: a.pausas, foco: a.foco }])),
    metas: [metas.metaP, metas.metaF, metas.metaT].every(ehNum) ? { metaP: metas.metaP, metaF: metas.metaF, metaT: metas.metaT, m: ehNum(metas.m) ? metas.m : 0 } : null,
    gatinho: ehNum(g.m) ? {
      m: g.m, nome: texto(g.nome, 20) || null, metaPassos: ehNum(g.metaPassos) ? g.metaPassos : 6000,
      roupa: Array.isArray(g.roupa) && g.roupa.length === 7 && g.roupa.every(Number.isInteger) ? g.roupa : [-1, -1, -1, -1, -1, -1, 0],
      treino: [t.dia, t.semanas, t.n, t.meta].every(ehNum) ? { dia: t.dia, semanas: t.semanas, n: t.n, meta: t.meta } : null,
    } : null,
  };
}

const maisNovo = (a, b) => (!a ? b : !b ? a : b.m > a.m ? b : a);

// Em empate vale o de "a". Nada some, a não ser refeição apagada depois da última edição
export function juntar(a, b) {
  const apagadas = { ...a.apagadas };
  for (const [id, m] of Object.entries(b.apagadas)) apagadas[id] = Math.max(m, apagadas[id] ?? 0);
  const porId = new Map(a.refeicoes.map((r) => [r.id, r]));
  for (const r of b.refeicoes) {
    const outra = porId.get(r.id);
    if (!outra) { porId.set(r.id, r); continue; }
    const foto = outra.foto ?? r.foto, { id, t, m, itens } = maisNovo(outra, r);
    porId.set(id, { id, t, m, itens, ...((outra.nuvem || r.nuvem) && { nuvem: true }), ...(foto && { foto }) });
  }
  return {
    refeicoes: [...porId.values()].filter((r) => !(apagadas[r.id] >= r.m)).sort((x, y) => x.t - y.t || (x.id < y.id ? -1 : 1)),
    apagadas,
    treinos: [...new Set([...a.treinos, ...b.treinos])].sort((x, y) => x - y),
    atividades: juntarAtividades(a.atividades, b.atividades),
    metas: maisNovo(a.metas, b.metas),
    gatinho: maisNovo(a.gatinho, b.gatinho),
  };
}

// Fica sempre o maior valor: um pet novo começa do zero, mas o que a pessoa já fez no dia vale
export function juntarAtividades(a, b) {
  const tudo = { ...a };
  for (const [d, y] of Object.entries(b)) {
    const x = tudo[d];
    tudo[d] = x ? { passos: Math.max(x.passos, y.passos), agua: Math.max(x.agua, y.agua), pausas: Math.max(x.pausas, y.pausas), foco: Math.max(x.foco, y.foco) } : y;
  }
  return tudo;
}
