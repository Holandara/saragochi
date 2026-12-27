import { Component, computed, input } from '@angular/core';

// Cada letra é uma cor da paleta e cada caractere é um pixel, numa grade de 16 x 16
const CORES: Record<string, string> = { '#': '#2b1d4a', w: '#fff8e8', b: '#fff1c4', y: '#ffce5a', p: '#ee6f9b', l: '#b39dff', t: '#3f9fc0' };

const DESENHOS = {
  camera: ['', '', '.....######', '....#llllll#', '.####llllll####', '#llllllllllllll#', '#lyll######llll#', '#lll##tttt##lll#', '#lll#twtttt#lll#', '#lll#tttttt#lll#', '#lll##tttt##lll#', '#llll######llll#', '#llllllllllllll#', '.##############'],
  bluetooth: ['.......##', '.......###', '.......####', '...##..##.##', '....##.##..##', '.....####.##', '......#####', '.......###', '......#####', '.....####.##', '....##.##..##', '...##..##.##', '.......####', '.......###', '.......##'],
  engrenagem: ['......####', '..##..#ll#..##', '.#ll###ll###ll#', '.#llllllllllll#', '..#llllllllll#', '..#lll####lll#', '###ll#bbbb#ll###', '#llll#bbbb#llll#', '#llll#bbbb#llll#', '###ll#bbbb#ll###', '..#lll####lll#', '..#llllllllll#', '.#llllllllllll#', '.#ll###ll###ll#', '..##..#ll#..##', '......####'],
  talheres: ['', '..#.#.#....##', '..#.#.#...#w#', '..#.#.#...#w#', '..#.#.#...#w#', '..#####...#w#', '..#####...#w#', '...###....#w#', '....#.....#w#', '....#.....###', '....#......#', '....#......#', '....#......#', '....#......#', '....#......#'],
  fechar: ['', '', '', '...##......##', '....##....##', '.....##..##', '......####', '.......##', '.......##', '......####', '.....##..##', '....##....##', '...##......##'],
  mais: ['', '', '', '.......##', '.......##', '.......##', '.......##', '...##########', '...##########', '.......##', '.......##', '.......##', '.......##'],
  lixo: ['', '......####', '..############', '..#pppppppppp#', '..############', '...#bbbbbbbb#', '...#b#b##b#b#', '...#b#b##b#b#', '...#b#b##b#b#', '...#b#b##b#b#', '...#b#b##b#b#', '...#b#b##b#b#', '...#bbbbbbbb#', '...##########'],
  copiar: ['', '', '..#########', '..#bbbbbbb#', '..#bbbbbbb#', '..#bb#########', '..#bb#wwwwwww#', '..#bb#wlllllw#', '..#bb#wwwwwww#', '..#bb#wlllllw#', '..#bb#wwwwwww#', '..####wlllllw#', '.....#wwwwwww#', '.....#########'],
  restaurar: ['', '', '.....#', '....##', '...########', '..##########', '...########.##', '....##....####', '.....#.....###', '............##', '...........###', '....#########', '....########'],
  halter: ['', '', '', '', '...##......##', '..#pp#....#pp#', '.##pp######pp##', '##lppwwwwwwppl##', '##lppwwwwwwppl##', '.##pp######pp##', '..#pp#....#pp#', '...##......##'],
  chama: ['', '.......##', '.......#p#', '......#pp#', '.....#ppp##', '....#pppp#p#', '...#pppppppp#', '..#ppppypppp#', '..#pppyyyppp#', '..#ppyyyyypp#', '..#ppyybyypp#', '..#ppyybbypp#', '...#ppybbyp#', '....#######'],
  casa: ['', '', '.......##', '......#yy#', '.....#yyyy#', '....#yyyyyy#', '...#yyyyyyyy#', '..#yyyyyyyyyy#', '.###wwwwwwww###', '...#wwwwwwww#', '...#ww####ww#', '...#ww#pp#ww#', '...#ww#pp#ww#', '...##########'],
  barras: ['', '', '...........####', '...........#ll#', '...........#ll#', '......####.#ll#', '......#pp#.#ll#', '......#pp#.#ll#', '......#pp#.#ll#', '.####.#pp#.#ll#', '.#yy#.#pp#.#ll#', '.#yy#.#pp#.#ll#', '.#yy#.#pp#.#ll#', '.####.####.####'],
  passos: ['', '...###', '..#www#', '..#www#..###', '..#www#.#www#', '..#www#.#www#', '...#ww#.#www#', '...####.#www#', '........#ww#', '...####.####', '...#ww#', '....##..####', '........#ww#', '.........##'],
  gota: ['', '.......##', '.......##', '......#tt#', '......#tt#', '.....#tttt#', '....#tttttt#', '....#twtttt#', '...#twtttttt#', '...#twtttttt#', '...#tttttttt#', '...#tttttttt#', '....#tttttt#', '.....######'],
  livro: ['', '', '', '.######..######', '.#wwww####wwww#', '.#wllww##wwllw#', '.#wwwww##wwwww#', '.#wllww##wwllw#', '.#wwwww##wwwww#', '.#wllww##wwllw#', '.#wwwww##wwwww#', '.####ww##ww####', '.....######'],
  raio: ['', '.........###', '........#yy#', '.......#yy#', '......#yy#', '.....#yyy###', '....#yyyyyy#', '....####yyy#', '......#yyy#', '......#yy#', '.....#yy#', '.....#y#', '.....##'],
  seta: ['', '', '', '', '.....##', '......##', '.......##', '........##', '........##', '.......##', '......##', '.....##'],
} satisfies Record<string, string[]>;

export type NomeIcone = keyof typeof DESENHOS;

@Component({
  selector: 'app-icone',
  template: `
    <svg viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">
      @for (t of tracos(); track t.cor) { <path [attr.fill]="t.cor" [attr.d]="t.d" /> }
    </svg>
  `,
})
export class Icone {
  readonly nome = input.required<NomeIcone>();

  protected readonly tracos = computed(() => {
    const porCor = new Map<string, string>();
    DESENHOS[this.nome()].forEach((linha, y) => {
      for (const { 0: trecho, index: x } of linha.matchAll(/([^.])\1*/g)) {
        const cor = CORES[trecho[0]];
        porCor.set(cor, (porCor.get(cor) ?? '') + `M${x} ${y}h${trecho.length}v1h-${trecho.length}z`);
      }
    });
    return [...porCor].map(([cor, d]) => ({ cor, d }));
  });
}
