export interface Alimento {
  nome: string;
  g: number;
  p100: number; // proteína em 100 g
  f100: number; // fibra em 100 g
  k100?: number; // kcal em 100 g; refeições antigas não têm
  manual?: boolean;
}

export interface Refeicao {
  id: string;
  t: number;
  itens: Alimento[];
  m?: number; // quando foi editada; sem isso vale t
  foto?: string; // miniatura guardada neste celular
  nuvem?: boolean; // há miniatura no Netlify
}

// O que o aparelho conta em um dia
export interface Atividade {
  passos: number;
  agua: number;
  pausas: number;
  foco: number;
}

// Como a placa guarda: último treino, semanas seguidas na meta, treinos na semana desse último e meta por semana
export interface Treino {
  dia: number;
  semanas: number;
  n: number;
  meta: number;
}

// Segundos desde 2000 na hora local, como no relógio da placa
export const horaDaPlaca = (ms = Date.now()) =>
  Math.floor(ms / 1000) - new Date(ms).getTimezoneOffset() * 60 - 946684800;
export const diaDaPlaca = (ms = Date.now()) => Math.floor(horaDaPlaca(ms) / 86400);

export const dataDoDia = (dia: number) => new Date(2000, 0, 1 + dia);
export const diaDaSemana = (dia: number) => (dia + 5) % 7; // 0 = segunda
const semana = (dia: number) => Math.floor((dia + 5) / 7);

// Mesma regra do firmware (gymNow): só zera quando uma semana inteira termina sem bater a meta
export function treinoNoDia(t: Treino, hoje: number): Treino {
  const passou = semana(hoje) - semana(t.dia);
  if (passou <= 0) return t;
  return { ...t, n: 0, semanas: passou > 1 || t.n < t.meta ? 0 : t.semanas };
}

export const somar = (itens: Alimento[]) =>
  itens.reduce((s, i) => ({ p: s.p + (i.g * i.p100) / 100, f: s.f + (i.g * i.f100) / 100, k: s.k + (i.g * (i.k100 ?? 0)) / 100 }), { p: 0, f: 0, k: 0 });

export const numero = (v: number) => (Math.round(v * 10) / 10).toLocaleString('pt-BR');

// Data e hora locais no formato do campo datetime-local
export const paraCampo = (ms: number) => new Date(ms - new Date(ms).getTimezoneOffset() * 60000).toISOString().slice(0, 16);
export const inteiro = (v: number) => Math.round(v).toLocaleString('pt-BR');
export const hora = (ms: number) => new Date(ms).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
