import { Component, computed, inject, input } from '@angular/core';
import { Refeicao, hora, inteiro, numero, somar } from './contas';
import { Icone } from './icone';
import { Janelas } from './janelas';

@Component({
  selector: 'app-refeicoes',
  imports: [Icone],
  template: `
    <ul class="lista">
      @for (l of linhas(); track l.r.id) {
        <li>
          <button type="button" class="refeicao" (click)="editar(l.r)">
            @if (l.r.foto) {
              <img [src]="l.r.foto" alt="">
            } @else {
              <span class="vazio"><app-icone nome="talheres" /></span>
            }
            <span><b>{{ l.nomes }}</b><span class="nota">{{ l.quando }}<br>{{ l.conta }}</span></span>
          </button>
        </li>
      }
    </ul>
  `,
})
export class Refeicoes {
  readonly lista = input.required<Refeicao[]>();
  private readonly janelas = inject(Janelas);

  protected readonly linhas = computed(() => this.lista().map((r) => {
    const s = somar(r.itens), temKcal = r.itens.some((i) => i.k100 !== undefined);
    return {
      r, nomes: r.itens.map((i) => i.nome).join(', '),
      quando: hora(r.t) + (temKcal ? ` · ${inteiro(s.k)} kcal` : ''),
      conta: `${numero(s.p)} g prot. · ${numero(s.f)} g fibra`,
    };
  }));

  protected editar(antiga: Refeicao) {
    this.janelas.abrir({ tipo: 'prato', antiga, itens: antiga.itens, foto: antiga.foto });
  }
}
