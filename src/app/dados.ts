import { Injectable, computed, signal } from '@angular/core';
import { Atividade, Refeicao, Treino, diaDaPlaca, somar, treinoNoDia } from './contas';
import { Historico, juntar, juntarAtividades } from './juntar.mjs';

const ler = <T>(chave: string, padrao: T): T => {
  try {
    return JSON.parse(localStorage.getItem('pet.' + chave) ?? 'null') ?? padrao;
  } catch {
    return padrao;
  }
};
const guardar = (chave: string, valor: unknown) => localStorage.setItem('pet.' + chave, JSON.stringify(valor));

export interface Config {
  senha: string;
  codigo: string;
  metaP: number;
  metaF: number;
  metaT: number; // treinos por semana
  metasEm: number; // quando as metas mudaram
}

export interface Dia {
  dia: number;
  refeicoes: Refeicao[];
  total: { p: number; f: number; k: number };
  treinou: boolean;
  atividade?: Atividade;
}

// Tudo o que fica guardado neste navegador. Nuvem leva uma cópia para o Netlify
@Injectable({ providedIn: 'root' })
export class Dados {
  readonly config = signal<Config>({ senha: '', codigo: '', metaP: 50, metaF: 25, metaT: 3, metasEm: 0, ...ler<Partial<Config>>('cfg', {}) });
  readonly refeicoes = signal<Refeicao[]>(ler('refeicoes', []));
  readonly nome = signal<string | null>(ler('pet', null));
  readonly aviso = signal('');
  readonly dia = signal(diaDaPlaca());
  readonly diasDeTreino = signal<number[]>(ler('treinos', []));
  readonly atividades = signal<Record<number, Atividade>>(ler('atividades', {}));
  readonly metaPassos = signal<number>(ler('metaPassos', 6000));
  readonly roupa = signal<number[]>(ler('roupa', [-1, -1, -1, -1, -1, -1, 0]));
  readonly atualizado = signal<number | null>(ler('atualizado', null));
  private readonly ultimoTreino = signal<Treino | null>(ler('treino', null));
  private readonly apagadas = signal<Record<string, number>>(ler('apagadas', {}));
  // Contam mudanças feitas aqui, para Nuvem saber quando guardar
  readonly edicoes = signal(0);
  readonly leituras = signal(0);
  private readonly enviadas = signal(ler('enviadas', { dia: 0, n: 0 }));

  readonly deHoje = computed(() => this.refeicoes().filter((r) => diaDaPlaca(r.t) === this.dia()));
  readonly total = computed(() => somar(this.deHoje().flatMap((r) => r.itens)));
  readonly faltaEnviar = computed(() => {
    const e = this.enviadas();
    return this.deHoje().length > (e.dia === this.dia() ? e.n : 0);
  });

  readonly treino = computed(() => {
    const t = this.ultimoTreino();
    return t && treinoNoDia(t, this.dia());
  });

  readonly porDia = computed(() => {
    const mapa = new Map<number, Refeicao[]>();
    for (const r of this.refeicoes()) {
      const d = diaDaPlaca(r.t);
      mapa.set(d, [...(mapa.get(d) ?? []), r]);
    }
    return mapa;
  });
  // Todo dia com alguma coisa anotada, do mais novo para o mais antigo
  readonly diasComDados = computed(() =>
    [...new Set([...this.porDia().keys(), ...this.diasDeTreino(), ...Object.keys(this.atividades()).map(Number)])].sort((a, b) => b - a));

  doDia(dia: number): Dia {
    const refeicoes = this.porDia().get(dia) ?? [];
    return {
      dia, refeicoes, total: somar(refeicoes.flatMap((r) => r.itens)),
      treinou: this.diasDeTreino().includes(dia), atividade: this.atividades()[dia],
    };
  }

  receberAtividade(porDia: Record<number, Atividade>, metaPassos: number, roupa: number[]) {
    this.juntarAtividades(porDia);
    if (metaPassos !== this.metaPassos() || roupa.join() !== this.roupa().join()) this.leituras.update((n) => n + 1);
    this.metaPassos.set(metaPassos);
    guardar('metaPassos', metaPassos);
    if (roupa.join() !== this.roupa().join()) this.roupa.set(roupa);
    guardar('roupa', roupa);
    this.atualizado.set(Date.now());
    guardar('atualizado', this.atualizado());
  }

  private juntarAtividades(porDia: Record<number, Atividade>) {
    const depois = juntarAtividades(this.atividades(), porDia);
    if (JSON.stringify(depois) === JSON.stringify(this.atividades())) return;
    this.atividades.set(depois);
    guardar('atividades', depois);
    this.leituras.update((n) => n + 1);
  }

  receberTreino(t: Treino, dias: number[]) {
    if (JSON.stringify(t) !== JSON.stringify(this.ultimoTreino())) this.leituras.update((n) => n + 1);
    this.ultimoTreino.set(t);
    guardar('treino', t);
    this.juntarTreinos(dias);
  }

  private juntarTreinos(dias: number[]) {
    this.diasDeTreino.update((l) => [...new Set([...l, ...dias])].sort((a, b) => a - b));
    guardar('treinos', this.diasDeTreino());
  }

  atualizarDia() {
    this.dia.set(diaDaPlaca());
  }

  mudarConfig(parte: Partial<Config>) {
    const metas = 'metaP' in parte || 'metaF' in parte || 'metaT' in parte;
    this.config.update((c) => ({ ...c, ...parte, ...(metas && { metasEm: Date.now() }) }));
    guardar('cfg', this.config());
    if (metas || 'senha' in parte) this.edicoes.update((n) => n + 1);
  }

  mudarNome(nome: string) {
    this.nome.set(nome);
    guardar('pet', nome);
  }

  marcarEnviadas(dia: number, n: number) {
    this.enviadas.set({ dia, n });
    guardar('enviadas', { dia, n });
  }

  salvarRefeicoes(lista: Refeicao[]): boolean {
    const coube = this.gravarRefeicoes(lista);
    this.edicoes.update((n) => n + 1);
    return coube;
  }

  apagarRefeicao(id: string) {
    this.apagadas.update((a) => ({ ...a, [id]: Date.now() }));
    guardar('apagadas', this.apagadas());
    this.salvarRefeicoes(this.refeicoes().filter((r) => r.id !== id));
  }

  marcarNaNuvem(ids: string[]) {
    this.gravarRefeicoes(this.refeicoes().map((r) => (ids.includes(r.id) ? { ...r, nuvem: true } : r)));
  }

  historico(): Historico {
    const { metaP, metaF, metaT, metasEm } = this.config(), em = this.atualizado();
    return {
      refeicoes: this.refeicoes().map((r) => ({ ...r, m: r.m ?? r.t })), apagadas: this.apagadas(), treinos: this.diasDeTreino(), atividades: this.atividades(),
      metas: { metaP, metaF, metaT, m: metasEm },
      gatinho: em ? { m: em, nome: this.nome(), metaPassos: this.metaPassos(), roupa: this.roupa(), treino: this.ultimoTreino() } : null,
    };
  }

  // Junta com o que está aqui agora, que pode ter mudado durante o envio. Devolve se as refeições ou metas mudaram
  juntarHistorico(nuvem: Historico): boolean {
    const antes = this.historico(), h = juntar(nuvem, antes), semFoto = (x: Historico) => JSON.stringify([x.refeicoes.map(({ foto, ...r }) => r), x.metas]);
    this.apagadas.set(h.apagadas);
    guardar('apagadas', h.apagadas);
    this.diasDeTreino.set(h.treinos);
    guardar('treinos', h.treinos);
    this.atividades.set(h.atividades);
    guardar('atividades', h.atividades);
    if (h.metas) {
      const { m: metasEm, ...metas } = h.metas;
      this.config.update((c) => ({ ...c, ...metas, metasEm }));
      guardar('cfg', this.config());
    }
    const g = h.gatinho;
    if (g && g.m !== antes.gatinho?.m) {
      if (g.nome) this.mudarNome(g.nome);
      this.metaPassos.set(g.metaPassos);
      guardar('metaPassos', g.metaPassos);
      this.roupa.set(g.roupa);
      guardar('roupa', g.roupa);
      this.ultimoTreino.set(g.treino);
      guardar('treino', g.treino);
      this.atualizado.set(g.m);
      guardar('atualizado', g.m);
    }
    if (JSON.stringify(h.refeicoes) !== JSON.stringify(antes.refeicoes)) this.gravarRefeicoes(h.refeicoes);
    return semFoto(h) !== semFoto(antes);
  }

  // Devolve false quando não coube. As miniaturas mais antigas saem primeiro; os números ficam
  private gravarRefeicoes(lista: Refeicao[]): boolean {
    this.atualizarDia();
    lista = [...lista].sort((a, b) => a.t - b.t);
    for (let manter = 40; ; manter >>= 1) {
      lista = lista.map((r, i) => (i < lista.length - manter ? { ...r, foto: undefined } : r));
      this.refeicoes.set(lista);
      try {
        guardar('refeicoes', lista);
        return true;
      } catch {
        if (!manter) {
          this.aviso.set('Sem espaço para guardar. Apague refeições antigas.');
          return false;
        }
      }
    }
  }

  copia(): string {
    return JSON.stringify({ meals: this.refeicoes().map(({ foto, nuvem, m, ...r }) => r), treinos: this.diasDeTreino(), atividades: this.atividades() });
  }

  // Junta uma cópia às refeições atuais. Lança erro se o texto não for uma cópia válida
  restaurar(texto: string): number {
    const valida = (r: Refeicao) =>
      typeof r.id === 'string' && Number.isFinite(r.t) && Array.isArray(r.itens) &&
      r.itens.every((i) => typeof i.nome === 'string' && [i.g, i.p100, i.f100].every(Number.isFinite));
    const tenho = new Set(this.refeicoes().map((r) => r.id));
    const copia = JSON.parse(texto);
    const novas = (copia.meals as Refeicao[]).filter((r) => valida(r) && !tenho.has(r.id)).map((r) => ({ ...r, m: Date.now() }));
    this.salvarRefeicoes([...this.refeicoes(), ...novas]);
    if (Array.isArray(copia.treinos)) this.juntarTreinos(copia.treinos.filter(Number.isInteger));
    const atividades = Object.entries((copia.atividades ?? {}) as Record<number, Atividade>)
      .filter(([d, a]) => Number.isInteger(+d) && a && [a.passos, a.agua, a.pausas, a.foco].every(Number.isFinite));
    this.juntarAtividades(Object.fromEntries(atividades));
    return novas.length;
  }
}
