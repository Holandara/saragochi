import { Component, inject, output, signal } from '@angular/core';
import { Dados } from './dados';
import { Gatinho } from './gatinho';
import { Icone } from './icone';
import { Janela } from './janela';
import { Nuvem } from './nuvem';

@Component({
  selector: 'app-ajustes',
  imports: [Janela, Icone],
  template: `
    <app-janela #j titulo="Ajustes" (fechou)="fechou.emit()">
      <div class="dupla">
        <label>Proteína por dia (g)<input type="number" inputmode="numeric" [value]="config().metaP" (change)="mudarMeta('metaP', $event)"></label>
        <label>Fibra por dia (g)<input type="number" inputmode="numeric" [value]="config().metaF" (change)="mudarMeta('metaF', $event)"></label>
      </div>
      <p class="nota">Os valores iniciais, 50 g e 25 g, são os de referência dos rótulos no Brasil.</p>
      <label class="solto">Treinos por semana<input type="number" inputmode="numeric" [value]="config().metaT" (change)="mudarTreinos($event)"></label>
      <p class="nota">Bater essa meta soma uma semana ao streak de academia.</p>
      <hr>
      <label>Código do gatinho<input inputmode="numeric" maxlength="4" autocomplete="off" [value]="config().codigo" (change)="mudarTexto('codigo', $event)"></label>
      <label>Senha do app<input type="password" autocomplete="current-password" [value]="config().senha" (change)="mudarTexto('senha', $event)"></label>
      <p class="nota" role="status">{{ nuvem.frase() }}</p>
      <hr>
      <p>Cópia do histórico</p>
      <p class="nota">Com a senha do app ele já fica guardado no Netlify. Se quiser uma cópia sua, sem as fotos, use os botões abaixo.</p>
      <textarea #copia rows="3" aria-label="Cópia dos dados"></textarea>
      <p class="nota" role="status">{{ recado() }}</p>
      <div class="acoes">
        <button type="button" class="tecla leve" (click)="copiar(copia)"><app-icone nome="copiar" />Copiar</button>
        <button type="button" class="tecla leve" (click)="restaurar(copia.value)"><app-icone nome="restaurar" />Restaurar</button>
        <button type="button" class="tecla" (click)="j.fechar()">Fechar</button>
      </div>
    </app-janela>
  `,
})
export class Ajustes {
  readonly fechou = output<void>();
  private readonly dados = inject(Dados);
  private readonly gatinho = inject(Gatinho);
  protected readonly nuvem = inject(Nuvem);
  protected readonly config = this.dados.config;
  protected readonly recado = signal('');

  protected mudarMeta(qual: 'metaP' | 'metaF', e: Event) {
    const campo = e.target as HTMLInputElement;
    const v = Math.round(Math.min(500, Math.max(1, Number(campo.value) || this.config()[qual])));
    campo.value = String(v);
    this.dados.mudarConfig({ [qual]: v });
    this.gatinho.sincronizar();
  }

  protected mudarTreinos(e: Event) {
    const campo = e.target as HTMLInputElement;
    const metaT = Math.round(Math.min(7, Math.max(1, Number(campo.value) || this.config().metaT)));
    campo.value = String(metaT);
    this.dados.mudarConfig({ metaT });
    this.gatinho.mudarMetaDeTreino();
  }

  protected mudarTexto(qual: 'codigo' | 'senha', e: Event) {
    this.dados.mudarConfig({ [qual]: (e.target as HTMLInputElement).value.trim() });
  }

  protected async copiar(area: HTMLTextAreaElement) {
    area.value = this.dados.copia();
    try {
      await navigator.clipboard.writeText(area.value);
      this.recado.set('Copiado.');
    } catch {
      area.select();
      this.recado.set('Selecione e copie o texto acima.');
    }
  }

  protected restaurar(texto: string) {
    try {
      const n = this.dados.restaurar(texto);
      this.recado.set(n === 1 ? '1 refeição recuperada.' : `${n} refeições recuperadas.`);
      this.gatinho.sincronizar();
    } catch {
      this.recado.set('Cole aqui uma cópia feita por esta página.');
    }
  }
}
