import { Component, computed, input } from '@angular/core';
import { Meta } from './agenda';

const N = 44, FORA = 21.5, DENTRO = 13.5, VAO = 1.1; // em pixels da grade

// Uma fatia igual por meta; cada fatia se enche conforme a meta avança
@Component({
  selector: 'app-rosca',
  template: `
    <svg viewBox="0 0 44 44" shape-rendering="crispEdges" aria-hidden="true">
      @for (f of fatias(); track $index) { <path [attr.fill]="f.cor" [attr.fill-opacity]="f.cheia ? 1 : 0.25" [attr.d]="f.d" /> }
    </svg>
    <strong>{{ porcento() }}%</strong>
  `,
})
export class Rosca {
  readonly metas = input.required<Meta[]>();
  readonly porcento = input.required<number>();

  protected readonly fatias = computed(() => {
    const metas = this.metas(), passo = (2 * Math.PI) / metas.length;
    const partes = metas.flatMap((m) => [{ cor: m.cor, cheia: true, d: '' }, { cor: m.cor, cheia: false, d: '' }]);
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const dx = x + 0.5 - N / 2, dy = y + 0.5 - N / 2, raio = Math.hypot(dx, dy);
        if (raio > FORA || raio < DENTRO) continue;
        const angulo = (Math.atan2(dx, -dy) + 2 * Math.PI) % (2 * Math.PI), i = Math.min(metas.length - 1, Math.floor(angulo / passo));
        const dentro = angulo - i * passo, folga = VAO / raio;
        if (dentro < folga || dentro > passo - folga) continue;
        const cheia = (dentro - folga) / (passo - 2 * folga) < metas[i].fracao;
        partes[i * 2 + (cheia ? 0 : 1)].d += `M${x} ${y}h1v1h-1z`;
      }
    }
    return partes.filter((p) => p.d);
  });
}
