import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { hora } from './contas';
import { Dados } from './dados';
import { Gatinho } from './gatinho';
import { limpar } from './juntar.mjs';

// Mantém o histórico igual no celular e no Netlify. O celular vale sozinho quando não há internet
@Injectable({ providedIn: 'root' })
export class Nuvem {
  private readonly dados = inject(Dados);
  private readonly gatinho = inject(Gatinho);
  private readonly estado = signal<'parada' | 'guardando' | 'ok' | 'senha' | 'erro'>('parada');
  private readonly quando = signal(0);
  private readonly fotos = signal<Record<string, string>>({}); // miniaturas que não cabem mais no celular
  private readonly pedidas = new Set<string>();
  private relogio = 0;
  private hora = Infinity;
  private ocupada = false;
  private denovo = false;

  readonly frase = computed(() => {
    if (!this.dados.config().senha) return 'Digite a senha do app para guardar e recuperar o histórico no Netlify.';
    switch (this.estado()) {
      case 'guardando': return 'Guardando no Netlify...';
      case 'ok': return `Histórico guardado no Netlify às ${hora(this.quando())}.`;
      case 'senha': return 'Senha errada: o histórico está só neste celular.';
      case 'erro': return 'Não consegui falar com o Netlify. O histórico está neste celular e vou tentar de novo.';
      default: return '';
    }
  });

  constructor() {
    this.agendar(0);
    effect(() => { if (this.dados.edicoes()) this.agendar(2000); });
    effect(() => { if (this.dados.leituras()) this.agendar(60000); }); // passos mudam o tempo todo
    addEventListener('online', () => this.agendar(0));
  }

  agendar(ms: number) {
    const hora = Date.now() + ms;
    if (this.hora <= hora) return;
    clearTimeout(this.relogio);
    this.hora = hora;
    this.relogio = window.setTimeout(() => {
      this.hora = Infinity;
      this.sincronizar();
    }, ms);
  }

  foto(id: string): string | undefined {
    return this.fotos()[id];
  }

  async buscarFoto(id: string) {
    if (this.pedidas.has(id) || !this.dados.config().senha) return;
    this.pedidas.add(id);
    try {
      const r = await this.pedir('GET', undefined, id);
      const foto = r.ok ? await r.text() : '';
      if (foto.startsWith('data:image/jpeg;base64,')) this.fotos.update((f) => ({ ...f, [id]: foto }));
      else if (r.status !== 404) this.pedidas.delete(id);
    } catch {
      this.pedidas.delete(id);
    }
  }

  private async sincronizar() {
    if (this.ocupada) {
      this.denovo = true;
      return;
    }
    this.ocupada = true;
    try {
      do {
        this.denovo = false;
        if (!this.dados.config().senha) {
          this.estado.set('parada');
          break;
        }
        this.estado.set('guardando');
        this.estado.set(await this.passo());
      } while (this.denovo && this.estado() === 'ok');
    } catch {
      this.estado.set('erro');
    }
    this.ocupada = false;
    if (this.denovo) this.agendar(2000); // algo mudou durante uma falha, como a senha
  }

  private async passo(): Promise<'ok' | 'senha' | 'erro'> {
    const r = await this.pedir('POST', JSON.stringify(limpar(this.dados.historico())));
    if (r.status === 401) return 'senha';
    if (!r.ok) return 'erro';
    if (this.dados.juntarHistorico(limpar(await r.json()))) this.gatinho.sincronizar();
    const subiram: string[] = [];
    let falhou = false;
    for (const m of this.dados.refeicoes()) {
      if (!m.foto || m.nuvem) continue;
      const f = await this.pedir('PUT', m.foto, m.id);
      if (f.ok) subiram.push(m.id);
      else if (f.status !== 400) falhou = true;
      if (falhou) break;
    }
    if (subiram.length) {
      this.dados.marcarNaNuvem(subiram);
      this.denovo = true; // avisa ao servidor quais refeições têm foto
    }
    this.quando.set(Date.now());
    return falhou ? 'erro' : 'ok';
  }

  private pedir(method: string, body?: string, foto?: string) {
    return fetch('/api/dados' + (foto ? '?foto=' + encodeURIComponent(foto) : ''), {
      method, body, headers: { 'x-senha': encodeURIComponent(this.dados.config().senha) }, signal: AbortSignal.timeout(20000),
    });
  }
}
