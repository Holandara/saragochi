import { Component, computed, inject, signal } from '@angular/core';
import { Agenda } from './agenda';
import { Calendario } from './calendario';
import { inteiro } from './contas';
import { Dados, Dia } from './dados';
import { Icone } from './icone';

@Component({
  selector: 'app-semana',
  imports: [Calendario, Icone],
  templateUrl: './semana.html',
})
export class SemanaTela {
  protected readonly dados = inject(Dados);
  protected readonly agenda = inject(Agenda);
  protected readonly inteiro = inteiro;
  protected readonly quantosDias = signal(14);
  protected readonly qual = signal(0);

  protected readonly medidas = [
    { nome: 'Passos', cor: '#d95585', unidade: 'passos', meta: () => this.dados.metaPassos(), valor: (d: Dia) => d.atividade?.passos },
    { nome: 'Água', cor: '#2f9fc4', unidade: 'copos', meta: () => 8, valor: (d: Dia) => d.atividade?.agua },
    { nome: 'Estudo', cor: '#8f76ea', unidade: 'blocos', meta: () => 3, valor: (d: Dia) => d.atividade?.foco },
    { nome: 'Pausas', cor: '#c98a1e', unidade: 'pausas', meta: () => 4, valor: (d: Dia) => d.atividade?.pausas },
    { nome: 'Calorias', cor: '#d95585', unidade: 'kcal', meta: () => 0, valor: (d: Dia) => (d.total.k ? d.total.k : undefined) },
  ];
  protected readonly medida = computed(() => this.medidas[this.qual()]);

  protected readonly grafico = computed(() => {
    const m = this.medida(), meta = m.meta();
    const dias = this.agenda.semana().map((d) => ({ ...d, valor: d.futuro ? undefined : m.valor(this.dados.doDia(d.dia)) }));
    const com = dias.flatMap((d) => (d.valor === undefined ? [] : [d.valor])), topo = Math.max(meta, ...com, 1);
    return {
      meta, linha: (100 * meta) / topo, dias: dias.map((d) => ({ ...d, altura: (100 * (d.valor ?? 0)) / topo })),
      media: com.length ? com.reduce((s, v) => s + v, 0) / com.length : null,
      escolhido: dias.find((d) => d.dia === this.agenda.dia())!,
    };
  });

  protected readonly passados = computed(() => this.dados.diasComDados().filter((d) => d < this.dados.dia()));
  protected readonly anteriores = computed(() => this.passados().slice(0, this.quantosDias()).map((d) => this.dados.doDia(d)));

  protected frase(d: Dia) {
    const a = d.atividade, partes: string[] = [];
    if (a?.passos) partes.push(`${inteiro(a.passos)} passos`);
    if (a?.agua) partes.push(a.agua === 1 ? '1 copo' : `${a.agua} copos`);
    if (a?.foco) partes.push(`${a.foco} foco`);
    if (d.refeicoes.length) partes.push(d.refeicoes.length === 1 ? '1 refeição' : `${d.refeicoes.length} refeições`);
    return partes.join(' · ') || (d.treinou ? 'Treino' : 'Pausas ativas');
  }

  protected abrir(dia: number) {
    this.agenda.escolher(dia);
    this.agenda.aba.set('dia');
    scrollTo(0, 0);
  }
}
