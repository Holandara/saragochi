import { Component, ElementRef, OnDestroy, effect, inject, viewChild } from '@angular/core';
import { Dados } from './dados';

// gato.png: uma linha de 20 px por peça, quadros de 16 px (0 a 3 parado, 4 a 11 pulando)
const PARADO = [0, 1, 2, 3], PULANDO = [4, 5, 6, 7, 8, 9, 10, 11];
const TEMPO = [300, 250, 300, 250, 80, 120, 120, 200, 100, 120, 90, 100];
const ORDEM = [6, 4, 3, 5, 2, 1, 0]; // pelo, calça, blusa, pés, pescoço, rosto, cabeça

@Component({
  selector: 'app-gato',
  template: `<button type="button" [attr.aria-label]="'Fazer ' + (dados.nome() ?? 'o gatinho') + ' pular'" (click)="pular()"><canvas #tela width="16" height="20"></canvas></button>`,
})
export class Gato implements OnDestroy {
  protected readonly dados = inject(Dados);
  private readonly tela = viewChild.required<ElementRef<HTMLCanvasElement>>('tela');
  private readonly folha = new Image();
  private relogio = 0;
  private quadros = PARADO;
  private passo = 0;

  constructor() {
    this.folha.src = '/gato.png';
    this.folha.onload = () => this.andar();
    effect(() => {
      this.dados.roupa();
      this.desenhar();
    });
  }

  ngOnDestroy() {
    clearTimeout(this.relogio);
    this.folha.onload = null;
  }

  protected pular() {
    if (this.quadros === PULANDO || !this.folha.complete) return;
    clearTimeout(this.relogio);
    this.quadros = PULANDO;
    this.passo = 0;
    this.andar();
  }

  private andar() {
    this.desenhar();
    if (this.quadros === PARADO && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    this.relogio = window.setTimeout(() => {
      if (++this.passo >= this.quadros.length) {
        this.quadros = PARADO;
        this.passo = 0;
      }
      this.andar();
    }, TEMPO[this.quadros[this.passo]]);
  }

  private desenhar() {
    if (!this.folha.complete || !this.folha.naturalWidth) return;
    const c = this.tela().nativeElement.getContext('2d')!, roupa = this.dados.roupa();
    c.clearRect(0, 0, 16, 20);
    for (const parte of ORDEM) if (roupa[parte] >= 0) c.drawImage(this.folha, this.quadros[this.passo] * 16, roupa[parte] * 20, 16, 20, 0, 0, 16, 20);
  }
}
