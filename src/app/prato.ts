import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { Alimento, inteiro, numero, paraCampo, somar } from './contas';
import { Dados } from './dados';
import { Gatinho } from './gatinho';
import { Icone } from './icone';
import { Janela } from './janela';
import { Janelas, Prato } from './janelas';

// "inicial" preenche o campo uma vez só: reescrever enquanto se digita comeria a vírgula de "1,5"
interface Linha {
  id: number;
  inicial: Alimento;
  item: Alimento;
}

@Component({
  selector: 'app-prato',
  imports: [Janela, Icone],
  templateUrl: './prato.html',
})
export class PratoJanela implements OnInit {
  readonly prato = input.required<Prato>();
  protected readonly janelas = inject(Janelas);
  private readonly dados = inject(Dados);
  private readonly gatinho = inject(Gatinho);
  protected readonly numero = numero;
  protected readonly inteiro = inteiro;
  private proximo = 0;

  private quando = 0; // a foto pode ser da galeria, de outra hora ou dia
  protected campoQuando = '';
  protected readonly agora = paraCampo(Date.now());
  protected readonly linhas = signal<Linha[]>([]);
  protected readonly total = computed(() => somar(this.linhas().map((l) => l.item)));
  protected readonly temLidos = computed(() => this.linhas().some((l) => !l.item.manual));
  private readonly prontos = computed(() =>
    this.linhas().map((l) => ({ ...l.item, nome: l.item.nome.trim() })).filter((i) => i.nome && i.g > 0));
  protected readonly podeSalvar = computed(() => this.prontos().length > 0);

  ngOnInit() {
    this.quando = this.prato().antiga?.t ?? Date.now();
    this.campoQuando = paraCampo(this.quando);
    this.linhas.set(this.prato().itens.map((i) => this.linha(i)));
  }

  // À mão: com 100 g, o valor digitado é o total
  protected adicionar() {
    this.linhas.update((l) => [...l, this.linha({ nome: '', g: 100, p100: 0, f100: 0, k100: 0, manual: true })]);
  }

  protected tirar(id: number) {
    this.linhas.update((l) => l.filter((x) => x.id !== id));
  }

  protected mudar(id: number, parte: Partial<Alimento>) {
    this.linhas.update((l) => l.map((x) => (x.id === id ? { ...x, item: { ...x.item, ...parte } } : x)));
  }

  protected mudarQuando(e: Event) {
    const campo = e.target as HTMLInputElement, t = new Date(campo.value).getTime();
    if (Number.isFinite(t) && t > 0) this.quando = Math.min(t, Date.now());
    campo.value = paraCampo(this.quando);
  }

  protected valor(e: Event) {
    return Math.max(0, Number((e.target as HTMLInputElement).value) || 0);
  }

  protected texto(e: Event) {
    return (e.target as HTMLInputElement).value;
  }

  protected proteina = (i: Alimento) => numero((i.g * i.p100) / 100);
  protected calorias = (i: Alimento) => inteiro((i.g * (i.k100 ?? 0)) / 100);
  protected fibra = (i: Alimento) => numero((i.g * i.f100) / 100);

  protected salvar(j: Janela) {
    if (!this.podeSalvar()) return;
    const itens = this.prontos(), { antiga, miniatura } = this.prato(), lista = this.dados.refeicoes();
    const coube = this.dados.salvarRefeicoes(antiga
      ? lista.map((r) => (r.id === antiga.id ? { ...r, itens, t: this.quando, m: Date.now() } : r))
      : [...lista, { id: crypto.randomUUID(), t: this.quando, m: Date.now(), itens, foto: miniatura }]);
    if (!antiga && coube) this.dados.aviso.set('Refeição anotada.');
    j.fechar();
    this.gatinho.sincronizar();
  }

  protected apagar(j: Janela) {
    const id = this.prato().antiga?.id;
    if (id) this.dados.apagarRefeicao(id);
    j.fechar();
    this.gatinho.sincronizar();
  }

  private linha(item: Alimento): Linha {
    return { id: this.proximo++, inicial: item, item };
  }
}
