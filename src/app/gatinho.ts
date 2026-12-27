import { Injectable, inject, signal } from '@angular/core';
import { Atividade, Treino, diaDaPlaca, horaDaPlaca } from './contas';
import { Dados } from './dados';
import { Janelas } from './janelas';

// Ligação com o aparelho por Bluetooth. O protocolo está no LEIAME.md
const uuid = (n: number) => `7b1d000${n}-9a4e-4c57-8f2b-5e0c4a7d6310`;
const u16 = (v: number) => {
  v = Math.max(0, Math.min(65535, Math.round(v)));
  return [v & 255, v >> 8];
};
const u32 = (v: number) => [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, v >>> 24];
const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms));

interface Estado {
  nome: string;
  treino: Treino;
  dias: number[];
  atividade: Record<number, Atividade>;
  hoje: number;
  metaPassos: number;
  roupa: number[];
}

// Estado da placa (76 bytes; ver LEIAME.md). Devolve null enquanto o código não foi aceito
function lerEstado(v: DataView): Estado | null {
  if (v.byteLength < 2 || v.getUint8(0) !== 3) throw new Error('O firmware do gatinho é de outra versão.');
  if (!v.getUint8(1) || v.byteLength < 76) return null;
  const nome: number[] = [];
  for (let i = 2; i < 11 && v.getUint8(i); i++) nome.push(v.getUint8(i));
  const dia = v.getUint32(11, true), dias: number[] = [];
  for (let i = 0; dia && i < 64; i++) if ((v.getUint32(i < 32 ? 15 : 19, true) >>> (i % 32)) & 1) dias.push(dia - i);
  const hoje = v.getUint32(27, true), atividade: Record<number, Atividade> = {};
  const ler = (p: number): Atividade => ({ passos: v.getUint16(p, true), agua: v.getUint8(p + 2), pausas: v.getUint8(p + 3), foco: v.getUint8(p + 4) });
  atividade[hoje] = ler(34);
  for (let i = 1; i <= Math.min(6, v.getUint8(33)); i++) {
    const a = ler(39 + (6 - i) * 5);
    if (a.passos || a.agua || a.pausas || a.foco) atividade[hoje - i] = a;
  }
  return {
    hoje, atividade, metaPassos: v.getUint16(31, true) || 6000, roupa: Array.from({ length: 7 }, (_, i) => v.getInt8(69 + i)),
    nome: new TextDecoder().decode(Uint8Array.from(nome)) || 'Gatinho',
    treino: { dia, semanas: v.getUint16(23, true), n: v.getUint8(25), meta: v.getUint8(26) || 3 },
    dias,
  };
}

@Injectable({ providedIn: 'root' })
export class Gatinho {
  private readonly dados = inject(Dados);
  private readonly janelas = inject(Janelas);
  readonly estado = signal<'solto' | 'procurando' | 'ligado'>('solto');
  private aparelho: Aparelho | null = null;
  private comando: Caracteristica | null = null;
  private fila: Promise<unknown> = Promise.resolve();
  private enviando = false;
  private denovo = false;

  async conectar() {
    if (this.estado() === 'ligado') return this.aparelho?.gatt.disconnect();
    if (!navigator.bluetooth) return this.dados.aviso.set('Este navegador não tem Bluetooth. Abra a página no Bluefy.');
    this.estado.set('procurando');
    this.dados.aviso.set('Acorde o gatinho e escolha "Saragochi" na lista.');
    try {
      const novo = await navigator.bluetooth.requestDevice({ filters: [{ services: [uuid(1)] }, { name: 'Saragochi' }], optionalServices: [uuid(1)] });
      if (this.aparelho !== novo) {
        this.aparelho = novo;
        novo.addEventListener('gattserverdisconnected', () => this.caiu());
      }
      const servico = await (await novo.gatt.connect()).getPrimaryService(uuid(1));
      const estado = await servico.getCharacteristic(uuid(2));
      this.comando = await servico.getCharacteristic(uuid(3));
      estado.addEventListener('characteristicvaluechanged', () => {
        try {
          this.receber(estado.value && lerEstado(estado.value));
        } catch (e) {
          this.dados.aviso.set((e as Error).message);
        }
      });
      await estado.startNotifications();
      await this.parear(estado);
      await this.escrever([84, ...u32(horaDaPlaca())]);
      await this.escrever([71, this.dados.config().metaT]);
      this.estado.set('ligado');
      this.dados.aviso.set('');
      await this.sincronizar();
    } catch (e) {
      const erro = e as Error;
      this.estado.set('solto');
      this.comando = null;
      if (this.aparelho?.gatt.connected) this.aparelho.gatt.disconnect();
      this.dados.aviso.set(erro.name === 'NotFoundError'
        ? 'Nenhum gatinho escolhido. Se ele não apareceu, toque na tela dele para acordar.'
        : erro.message || 'Não consegui conectar.');
    }
  }

  // Manda só o que é de hoje; repetir não conta duas vezes na placa
  async sincronizar() {
    if (this.estado() !== 'ligado') return;
    if (this.enviando) {
      this.denovo = true;
      return;
    }
    this.enviando = true;
    do {
      this.denovo = false;
      this.dados.atualizarDia();
      const dia = diaDaPlaca(), n = this.dados.deHoje().length, t = this.dados.total(), c = this.dados.config();
      const foi = await this.escrever([82, ...u32(dia), Math.min(255, n), ...u16(t.p), ...u16(t.f), ...u16(c.metaP), ...u16(c.metaF)]);
      if (foi) this.dados.marcarEnviadas(dia, n);
    } while (this.denovo);
    this.enviando = false;
  }

  async mudarMetaDeTreino() {
    if (this.estado() === 'ligado') await this.escrever([71, this.dados.config().metaT]);
  }

  private receber(e: Estado | null | undefined): boolean {
    if (!e) return false;
    this.dados.mudarNome(e.nome);
    if (Math.abs(e.hoje - diaDaPlaca()) > 1) return true; // relógio do aparelho errado: a página acerta a hora e recebe de novo
    this.dados.receberTreino(e.treino, e.dias);
    this.dados.receberAtividade(e.atividade, e.metaPassos, e.roupa);
    return true;
  }

  private async parear(estado: Caracteristica) {
    let codigo: string | null = this.dados.config().codigo;
    for (let n = 0; n < 4; n++) {
      if (!codigo) {
        codigo = await this.janelas.perguntar({
          titulo: 'Código do gatinho',
          nota: (n > 0 ? 'Código errado. ' : '') + 'No aparelho: Ajustes, Celular, Parear. São 4 números.',
          rotulo: 'Código', botao: 'Parear', formato: /^\d{4}$/,
        });
        if (!codigo) throw new Error('Pareamento cancelado.');
      }
      if (!this.comando) throw new Error('O gatinho desconectou.');
      if (!(await this.escrever([80, ...new TextEncoder().encode(codigo)]))) throw new Error('O gatinho não respondeu. Tente de novo.');
      for (let i = 0; i < 8; i++) {
        await esperar(150);
        if (this.receber(lerEstado(await estado.readValue()))) {
          this.dados.mudarConfig({ codigo });
          return;
        }
      }
      codigo = null;
    }
    throw new Error('Código errado muitas vezes. Desligue e ligue o gatinho.');
  }

  private escrever(bytes: number[]): Promise<boolean> {
    const c = this.comando, dado = Uint8Array.from(bytes);
    if (!c) return Promise.resolve(false);
    const envio = this.fila.then(async () => {
      try {
        await (c.writeValueWithResponse ? c.writeValueWithResponse(dado) : c.writeValue(dado));
        return true;
      } catch {
        return false;
      }
    });
    this.fila = envio;
    return envio;
  }

  private caiu() {
    if (this.estado() !== 'solto') this.dados.aviso.set('O gatinho desconectou.');
    this.comando = null;
    if (this.estado() === 'ligado') this.estado.set('solto'); // se ainda estava pareando, conectar() termina o serviço
  }
}
