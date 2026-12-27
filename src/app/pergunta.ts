import { Component, inject, input } from '@angular/core';
import { Janela } from './janela';
import { Janelas, Pergunta } from './janelas';

@Component({
  selector: 'app-pergunta',
  imports: [Janela],
  template: `
    <app-janela #j [titulo]="dados().titulo" (fechou)="janelas.fechar(dados())">
      <p class="nota">{{ dados().nota }}</p>
      <form (submit)="$event.preventDefault(); responder(campo.value, j)">
        <label>{{ dados().rotulo }}
          <input #campo autofocus [type]="dados().senha ? 'password' : 'text'" [attr.inputmode]="dados().formato ? 'numeric' : null"
            [attr.maxlength]="dados().formato ? 4 : null" [attr.autocomplete]="dados().senha ? 'current-password' : 'off'">
        </label>
        <div class="acoes">
          <button type="button" class="tecla leve" (click)="j.fechar()">Cancelar</button>
          <button type="submit" class="tecla">{{ dados().botao }}</button>
        </div>
      </form>
    </app-janela>
  `,
})
export class PerguntaJanela {
  readonly dados = input.required<Pergunta>();
  protected readonly janelas = inject(Janelas);

  protected responder(texto: string, j: Janela) {
    const valor = texto.trim(), formato = this.dados().formato;
    if (!valor || (formato && !formato.test(valor))) return;
    this.dados().responder(valor);
    j.fechar();
  }
}
