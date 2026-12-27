import { Component, computed, inject } from '@angular/core';
import { Agenda } from './agenda';
import { Calendario } from './calendario';
import { diaDaPlaca, hora, inteiro } from './contas';
import { Dados } from './dados';
import { Gatinho } from './gatinho';
import { Gato } from './gato';
import { Icone } from './icone';
import { Refeicoes } from './refeicoes';
import { Rosca } from './rosca';

@Component({
  selector: 'app-dia',
  imports: [Calendario, Gato, Icone, Refeicoes, Rosca],
  templateUrl: './dia.html',
})
export class DiaTela {
  protected readonly dados = inject(Dados);
  protected readonly agenda = inject(Agenda);
  protected readonly gatinho = inject(Gatinho);
  protected readonly inteiro = inteiro;
  protected readonly blocos = (n: number, total: number) => Array.from({ length: total }, (_, i) => i < n);

  // Refeições anotadas antes das calorias existirem não contam como zero
  protected readonly temCalorias = computed(() => this.agenda.resumo().refeicoes.some((r) => r.itens.some((i) => i.k100 !== undefined)));

  protected readonly destaque = computed(() => {
    const a = this.agenda, r = a.resumo(), nada = !r.atividade && !r.refeicoes.length && !r.treinou;
    if (!a.eHoje()) return nada ? { titulo: a.data(a.dia()), texto: 'Nada anotado nesse dia.' } : { titulo: a.data(a.dia()), texto: `Você fechou ${a.porcento()}% do dia.` };
    if (!r.atividade) return { titulo: 'Seu dia de hoje', texto: 'Conecte o gatinho para trazer passos, água e foco.' };
    const abertas = a.metas().filter((m) => m.fracao < 1 && m.falta).sort((x, y) => y.fracao - x.fracao);
    return abertas.length ? { titulo: 'Desafio de hoje', texto: `${abertas[0].falta}.` } : { titulo: 'Dia completo!', texto: 'Passos, água, estudo e pausas fechados.' };
  });

  protected readonly ligacao = computed(() => {
    switch (this.gatinho.estado()) {
      case 'ligado': return `${this.dados.nome() ?? 'Gatinho'} conectado`;
      case 'procurando': return 'Procurando...';
      default: return 'Conectar';
    }
  });

  protected readonly quando = computed(() => {
    const t = this.dados.atualizado();
    if (this.gatinho.estado() === 'ligado' || !t) return '';
    const dia = diaDaPlaca(t);
    return `Atualizado ${dia === this.dados.dia() ? 'às ' + hora(t) : this.agenda.data(dia).toLowerCase()}`;
  });
}
