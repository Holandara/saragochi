import { Injectable, computed, signal } from '@angular/core';
import { Atividade, Refeicao, Treino, diaDaPlaca, somar, treinoNoDia } from './contas';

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
}

export interface Dia {
  dia: number;
  refeicoes: Refeicao[];
  total: { p: number; f: number; k: number };
  treinou: boolean;
  atividade?: Atividade;
}

// Tudo o que fica guardado, só neste navegador
@Injectable({ providedIn: 'root' })
export class Dados {
  readonly config = signal<Config>({ senha: '', codigo: '', metaP: 50, metaF: 25, metaT: 3, ...ler<Partial<Config>>('cfg', {}) });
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
    this.metaPassos.set(metaPassos);
    guardar('metaPassos', metaPassos);
    if (roupa.join() !== this.roupa().join()) this.roupa.set(roupa);
    guardar('roupa', roupa);
    this.atualizado.set(Date.now());
    guardar('atualizado', this.atualizado());
  }

  // Fica sempre o maior valor: um pet novo começa do zero, mas o que a pessoa já fez no dia vale
  private juntarAtividades(porDia: Record<number, Atividade>) {
    this.atividades.update((antes) => {
      const depois = { ...antes };
      for (const [d, a] of Object.entries(porDia)) {
        const b = depois[+d];
        depois[+d] = b ? { passos: Math.max(a.passos, b.passos), agua: Math.max(a.agua, b.agua), pausas: Math.max(a.pausas, b.pausas), foco: Math.max(a.foco, b.foco) } : a;
      }
      return depois;
    });
    guardar('atividades', this.atividades());
  }

  receberTreino(t: Treino, dias: number[]) {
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
    this.config.update((c) => ({ ...c, ...parte }));
    guardar('cfg', this.config());
  }

  mudarNome(nome: string) {
    this.nome.set(nome);
    guardar('pet', nome);
  }

  marcarEnviadas(dia: number, n: number) {
    this.enviadas.set({ dia, n });
    guardar('enviadas', { dia, n });
  }

  // Devolve false quando não coube. As miniaturas mais antigas saem primeiro; os números ficam
  salvarRefeicoes(lista: Refeicao[]): boolean {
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
    return JSON.stringify({ meals: this.refeicoes().map(({ foto, ...r }) => r), treinos: this.diasDeTreino(), atividades: this.atividades() });
  }

  // Junta uma cópia às refeições atuais. Lança erro se o texto não for uma cópia válida
  restaurar(texto: string): number {
    const valida = (r: Refeicao) =>
      typeof r.id === 'string' && Number.isFinite(r.t) && Array.isArray(r.itens) &&
      r.itens.every((i) => typeof i.nome === 'string' && [i.g, i.p100, i.f100].every(Number.isFinite));
    const tenho = new Set(this.refeicoes().map((r) => r.id));
    const copia = JSON.parse(texto);
    const novas = (copia.meals as Refeicao[]).filter((r) => valida(r) && !tenho.has(r.id));
    this.salvarRefeicoes([...this.refeicoes(), ...novas]);
    if (Array.isArray(copia.treinos)) this.juntarTreinos(copia.treinos.filter(Number.isInteger));
    const atividades = Object.entries((copia.atividades ?? {}) as Record<number, Atividade>)
      .filter(([d, a]) => Number.isInteger(+d) && a && [a.passos, a.agua, a.pausas, a.foco].every(Number.isFinite));
    this.juntarAtividades(Object.fromEntries(atividades));
    return novas.length;
  }
}
