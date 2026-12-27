import { Injectable, inject } from '@angular/core';
import { Alimento } from './contas';
import { Dados } from './dados';
import { Janelas } from './janelas';

export interface Foto {
  grande: string;
  miniatura: string;
}

@Injectable({ providedIn: 'root' })
export class Ia {
  private readonly dados = inject(Dados);
  private readonly janelas = inject(Janelas);

  // Redesenhar também apaga o local e a data gravados na foto
  async reduzir(arquivo: File): Promise<Foto> {
    const url = URL.createObjectURL(arquivo);
    const img = new Image();
    try {
      img.src = url;
      await img.decode();
    } catch {
      throw new Error('Não consegui abrir essa foto.');
    } finally {
      URL.revokeObjectURL(url);
    }
    const copiar = (w: number, h: number, sx: number, sy: number, sw: number, sh: number, q: number) => {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      c.getContext('2d')!.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
      return c.toDataURL('image/jpeg', q);
    };
    const w = img.naturalWidth, h = img.naturalHeight, lado = Math.min(w, h);
    const k = Math.min(1, 1024 / Math.max(w, h));
    return {
      grande: copiar(Math.round(w * k), Math.round(h * k), 0, 0, w, h, 0.8),
      miniatura: copiar(144, 144, (w - lado) / 2, (h - lado) / 2, lado, lado, 0.7),
    };
  }

  async ler(foto: Foto): Promise<Alimento[]> {
    for (let errou = false; ; errou = true) {
      if (!this.dados.config().senha || errou) {
        const senha = await this.janelas.perguntar({
          titulo: 'Senha do app',
          nota: errou ? 'Essa senha não bateu com a SENHA_APP do Netlify.' : 'É a SENHA_APP que você criou no Netlify. Só precisa digitar uma vez.',
          rotulo: 'Senha', botao: 'Salvar', senha: true,
        });
        if (!senha) throw new Error('Sem a senha a IA não pode ler a foto.');
        this.dados.mudarConfig({ senha });
      }
      let r: Response;
      try {
        r = await fetch('/api/foto', {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-senha': encodeURIComponent(this.dados.config().senha) },
          body: JSON.stringify({ foto: foto.grande.split(',')[1] }),
        });
      } catch {
        throw new Error('Sem internet para ler a foto.');
      }
      if (r.status === 401) continue;
      const d = (await r.json().catch(() => null)) as { itens?: { nome: string; gramas: number; p100: number; f100: number; k100?: number }[]; erro?: string } | null;
      if (!r.ok || !d?.itens) throw new Error(d?.erro || 'A IA não respondeu. Tente de novo.');
      return d.itens.map((i) => ({ nome: i.nome, g: i.gramas, p100: i.p100, f100: i.f100, k100: i.k100 }));
    }
  }
}
