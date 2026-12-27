import { Component, inject } from '@angular/core';
import { Agenda } from './agenda';
import { Icone } from './icone';

// Mês, setas e a semana do dia escolhido
@Component({
  selector: 'app-calendario',
  imports: [Icone],
  template: `
    <div class="mes">
      <h2>{{ agenda.mes() }}</h2>
      <button type="button" aria-label="Semana anterior" (click)="agenda.escolher(agenda.dia() - 7)"><app-icone class="volta" nome="seta" /></button>
      <button type="button" aria-label="Próxima semana" [disabled]="agenda.eHoje()" (click)="agenda.escolher(agenda.dia() + 7)"><app-icone nome="seta" /></button>
    </div>
    <div class="dias">
      @for (d of agenda.semana(); track d.dia) {
        <button type="button" [class.escolhido]="d.dia === agenda.dia()" [class.cheio]="d.cheio" [disabled]="d.futuro"
          [attr.aria-label]="agenda.data(d.dia)" [attr.aria-current]="d.dia === agenda.dia() ? 'date' : null" (click)="agenda.escolher(d.dia)">
          <span>{{ d.letra }}</span><b>{{ d.numero }}</b>
        </button>
      }
    </div>
  `,
})
export class Calendario {
  protected readonly agenda = inject(Agenda);
}
