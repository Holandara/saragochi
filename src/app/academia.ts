import { Component, computed, inject } from '@angular/core';
import { Agenda } from './agenda';
import { diaDaSemana } from './contas';
import { Dados } from './dados';
import { Icone } from './icone';

@Component({
  selector: 'app-academia',
  imports: [Icone],
  template: `
    <section class="cartao destaque verde">
      @if (dados.treino(); as t) {
        <div>
          <h2>{{ t.semanas > 1 ? t.semanas + ' semanas seguidas' : t.semanas ? '1 semana na meta' : 'Bata a meta para começar' }}</h2>
          <p>{{ t.n }} de {{ t.meta }} treinos nesta semana</p>
          <div class="blocos">@for (cheio of blocos(t.n, t.meta); track $index) { <i [class.cheio]="cheio"></i> }</div>
        </div>
        <app-icone class="grande" [nome]="t.semanas ? 'chama' : 'halter'" />
      } @else {
        <div><h2>Seu streak</h2><p>Conecte o gatinho na aba Hoje para trazer seus treinos.</p></div>
        <app-icone class="grande" nome="halter" />
      }
    </section>
    <section class="cartao escuro" aria-labelledby="titulo-treinos">
      <h2 id="titulo-treinos">Últimas 5 semanas</h2>
      <ul class="treinos">
        @for (l of 'STQQSSD'.split(''); track $index) { <li class="letra" aria-hidden="true">{{ l }}</li> }
        @for (d of dias(); track d.dia) {
          <li [class.feito]="d.treinou" [class.hoje]="d.hoje" [class.futuro]="d.futuro">
            @if (d.treinou) { <app-icone nome="halter" /> }
            <span class="so-leitor">{{ agenda.data(d.dia) }}: {{ d.treinou ? 'treinou' : 'sem treino' }}</span>
          </li>
        }
      </ul>
      <p class="nota">Marque o treino no aparelho, em Academia. Dia de folga não quebra a sequência: vale a meta da semana.</p>
    </section>
  `,
})
export class AcademiaTela {
  protected readonly dados = inject(Dados);
  protected readonly agenda = inject(Agenda);
  protected readonly blocos = (n: number, total: number) => Array.from({ length: Math.max(n, total) }, (_, i) => i < n);

  protected readonly dias = computed(() => {
    const hoje = this.dados.dia(), inicio = hoje - diaDaSemana(hoje) - 28, treinos = new Set(this.dados.diasDeTreino());
    return Array.from({ length: 35 }, (_, i) => ({ dia: inicio + i, treinou: treinos.has(inicio + i), hoje: inicio + i === hoje, futuro: inicio + i > hoje }));
  });
}
