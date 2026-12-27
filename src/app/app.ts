import { Component, inject, signal } from '@angular/core';
import { AcademiaTela } from './academia';
import { Agenda } from './agenda';
import { Ajustes } from './ajustes';
import { Refeicao } from './contas';
import { Dados } from './dados';
import { DiaTela } from './dia';
import { Gatinho } from './gatinho';
import { Icone } from './icone';
import { Foto, Ia } from './ia';
import { Janelas } from './janelas';
import { Nuvem } from './nuvem';
import { PerguntaJanela } from './pergunta';
import { PratoJanela } from './prato';
import { SemanaTela } from './semana';

@Component({
  selector: 'app-root',
  imports: [AcademiaTela, Ajustes, DiaTela, Icone, PerguntaJanela, PratoJanela, SemanaTela],
  templateUrl: './app.html',
  host: { '(document:visibilitychange)': 'voltou()' },
})
export class App {
  protected readonly dados = inject(Dados);
  protected readonly gatinho = inject(Gatinho);
  protected readonly janelas = inject(Janelas);
  private readonly ia = inject(Ia);
  private readonly nuvem = inject(Nuvem);
  protected readonly agenda = inject(Agenda);
  protected readonly lendo = signal(false);
  protected readonly titulos = { dia: 'Sua atividade', semana: 'Sua semana', academia: 'Academia' };

  protected ir(aba: 'dia' | 'semana' | 'academia') {
    if (aba === 'dia') this.agenda.escolher(this.dados.dia());
    this.agenda.aba.set(aba);
    scrollTo(0, 0);
  }

  protected voltou() {
    if (document.hidden) return;
    this.dados.atualizarDia();
    this.gatinho.sincronizar();
    this.nuvem.agendar(0);
  }

  protected async leu(camera: HTMLInputElement) {
    const arquivo = camera.files?.[0];
    if (!arquivo || this.lendo()) return;
    this.lendo.set(true);
    this.ir('dia');
    this.dados.aviso.set('Lendo a foto...');
    let foto: Foto | undefined;
    const abrir = (itens: Refeicao['itens'], recado?: string) =>
      this.janelas.abrir({ tipo: 'prato', itens, foto: foto?.grande, miniatura: foto?.miniatura, recado });
    try {
      foto = await this.ia.reduzir(arquivo);
      const itens = await this.ia.ler(foto);
      abrir(itens, itens.length ? undefined : 'Não achei comida nessa foto. Você pode anotar à mão.');
    } catch (e) {
      abrir([], `${(e as Error).message} Você pode anotar à mão.`);
    } finally {
      camera.value = ''; // permite repetir a mesma foto
      this.dados.aviso.set('');
      this.lendo.set(false);
    }
  }
}
