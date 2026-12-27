import { Component, computed, effect, inject, input } from '@angular/core';
import { Refeicao, hora, inteiro, numero, somar } from './contas';
import { Icone } from './icone';
import { Janelas } from './janelas';
import { Nuvem } from './nuvem';

@Component({
  selector: 'app-refeicoes',
  imports: [Icone],
  template: `
    <ul class="lista">
      @for (l of linhas(); track l.r.id) {
        <li>
          <button type="button" class="refeicao" (click)="editar(l.r, l.foto)">
            @if (l.foto) {
              <img [src]="l.foto" alt="">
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
  private readonly nuvem = inject(Nuvem);

  constructor() {
    effect(() => {
      for (const r of this.lista()) if (!r.foto && r.nuvem) this.nuvem.buscarFoto(r.id);
    });
  }

  protected readonly linhas = computed(() => this.lista().map((r) => {
    const s = somar(r.itens), temKcal = r.itens.some((i) => i.k100 !== undefined);
    return {
      r, foto: r.foto ?? this.nuvem.foto(r.id), nomes: r.itens.map((i) => i.nome).join(', '),
      quando: hora(r.t) + (temKcal ? ` · ${inteiro(s.k)} kcal` : ''),
      conta: `${numero(s.p)} g prot. · ${numero(s.f)} g fibra`,
    };
  }));

  protected editar(antiga: Refeicao, foto?: string) {
    this.janelas.abrir({ tipo: 'prato', antiga, itens: antiga.itens, foto });
  }
}
