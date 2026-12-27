import { AfterViewInit, Component, ElementRef, input, output, viewChild } from '@angular/core';

@Component({
  selector: 'app-janela',
  template: `
    <dialog #d class="janela" [attr.aria-label]="titulo()" (close)="fechou.emit()">
      <h2>{{ titulo() }}</h2>
      <div class="dentro"><ng-content /></div>
    </dialog>
  `,
})
export class Janela implements AfterViewInit {
  readonly titulo = input.required<string>();
  readonly fechou = output<void>();
  private readonly d = viewChild.required<ElementRef<HTMLDialogElement>>('d');

  ngAfterViewInit() {
    this.d().nativeElement.showModal();
  }

  fechar() {
    this.d().nativeElement.close();
  }
}
