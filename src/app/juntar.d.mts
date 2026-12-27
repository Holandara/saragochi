import type { Atividade, Refeicao, Treino } from './contas';

export interface Historico {
  refeicoes: Refeicao[];
  apagadas: Record<string, number>; // id: quando foi apagada
  treinos: number[];
  atividades: Record<number, Atividade>;
  metas: { metaP: number; metaF: number; metaT: number; m: number } | null;
  gatinho: { m: number; nome: string | null; metaPassos: number; roupa: number[]; treino: Treino | null } | null;
}

export const ID: RegExp;
export function limpar(x: unknown): Historico;
export function juntar(a: Historico, b: Historico): Historico;
export function juntarAtividades(a: Record<number, Atividade>, b: Record<number, Atividade>): Record<number, Atividade>;
