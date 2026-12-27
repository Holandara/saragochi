import { Injectable, computed, inject, signal } from '@angular/core';
import { dataDoDia, diaDaSemana, inteiro } from './contas';
import { Dados, Dia } from './dados';

export interface Meta {
  nome: string;
  cor: string;
  fracao: number; // de 0 a 1
  texto: string;
  falta: string;
}

const falta = (n: number, um: string, varios: string) => (n === 1 ? `Falta 1 ${um}` : `Faltam ${inteiro(n)} ${varios}`);

// Que aba e que dia estão na tela
@Injectable({ providedIn: 'root' })
export class Agenda {
  private readonly dados = inject(Dados);
  readonly aba = signal<'dia' | 'semana' | 'academia'>('dia');
  private readonly escolhido = signal<number | null>(null); // null acompanha o dia de hoje

  readonly dia = computed(() => this.escolhido() ?? this.dados.dia());
  readonly eHoje = computed(() => this.dia() === this.dados.dia());
  readonly resumo = computed(() => this.dados.doDia(this.dia()));
  readonly metas = computed(() => this.metasDe(this.resumo()));
  readonly porcento = computed(() => Math.floor((100 * this.metas().reduce((s, m) => s + m.fracao, 0)) / this.metas().length));

  // Segunda a domingo da semana do dia escolhido
  readonly semana = computed(() => {
    const segunda = this.dia() - diaDaSemana(this.dia()), hoje = this.dados.dia(), cheios = new Set(this.dados.diasComDados());
    return [...'STQQSSD'].map((letra, i) => {
      const dia = segunda + i;
      return { dia, letra, numero: dataDoDia(dia).getDate(), futuro: dia > hoje, hoje: dia === hoje, cheio: cheios.has(dia) };
    });
  });
  readonly mes = computed(() => dataDoDia(this.dia()).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }));

  escolher(dia: number) {
    this.escolhido.set(dia >= this.dados.dia() ? null : dia);
  }

  data(dia: number) {
    if (dia === this.dados.dia()) return 'Hoje';
    if (dia === this.dados.dia() - 1) return 'Ontem';
    const d = dataDoDia(dia), outroAno = d.getFullYear() !== new Date().getFullYear();
    return d.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit', ...(outroAno && { year: '2-digit' }) }).replace('.', '');
  }

  private metasDe({ atividade: a, total }: Dia): Meta[] {
    const c = this.dados.config(), metaPassos = this.dados.metaPassos();
    const meta = (nome: string, cor: string, v: number, m: number, um: string, varios: string): Meta =>
      ({ nome, cor, fracao: Math.min(1, v / m), texto: `${inteiro(v)} de ${inteiro(m)}`, falta: falta(m - v, um, varios) });
    const comida = (Math.min(1, total.p / c.metaP) + Math.min(1, total.f / c.metaF)) / 2;
    return [
      meta('Passos', '#d95585', a?.passos ?? 0, metaPassos, 'passo', 'passos'),
      meta('Água', '#2f9fc4', a?.agua ?? 0, 8, 'copo de água', 'copos de água'),
      meta('Estudo', '#8f76ea', a?.foco ?? 0, 3, 'bloco de foco', 'blocos de foco'),
      meta('Pausas', '#c98a1e', a?.pausas ?? 0, 4, 'pausa ativa', 'pausas ativas'),
      { nome: 'Nutrição', cor: '#3fae72', fracao: comida, texto: `${Math.floor(comida * 100)}%`, falta: '' },
    ];
  }
}
