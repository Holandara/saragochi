import { Injectable, signal } from '@angular/core';
import { Alimento, Refeicao } from './contas';

export interface Pergunta {
  tipo: 'pergunta';
  titulo: string;
  nota: string;
  rotulo: string;
  botao: string;
  senha?: boolean;
  formato?: RegExp;
  responder: (valor: string | null) => void;
}
export interface Prato {
  tipo: 'prato';
  antiga?: Refeicao;
  itens: Alimento[];
  foto?: string;
  miniatura?: string;
  recado?: string;
}
export type Aberta = Pergunta | Prato | { tipo: 'ajustes' };

// Janelas abertas, uma por cima da outra: um pedido de código não apaga a refeição em edição
@Injectable({ providedIn: 'root' })
export class Janelas {
  readonly abertas = signal<Aberta[]>([]);

  abrir(j: Aberta) {
    this.abertas.update((l) => [...l, j]);
  }

  fechar(j: Aberta) {
    if (j.tipo === 'pergunta') j.responder(null); // sem efeito se já respondeu
    this.abertas.update((l) => l.filter((x) => x !== j));
  }

  perguntar(p: Omit<Pergunta, 'tipo' | 'responder'>): Promise<string | null> {
    return new Promise((responder) => this.abrir({ ...p, tipo: 'pergunta', responder }));
  }
}
