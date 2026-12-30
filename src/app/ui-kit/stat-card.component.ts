import { Component, Input } from '@angular/core';
import { IonIcon } from '@ionic/angular/standalone';
import { registerUiKitIcons } from './register-ui-kit-icons';

@Component({
  selector: 'app-stat-card',
  standalone: true,
  imports: [IonIcon],
  template: `
    <article class="glass-panel stat-card">
      <div class="stat-top">
        <span class="stat-icon {{ tone }}"><ion-icon [name]="icon"></ion-icon></span>
        @if (trend) {
          <span class="trend"><ion-icon name="arrow-up-outline"></ion-icon> {{ trend }}</span>
        } @else {
          <span class="stat-caption">{{ caption }}</span>
        }
      </div>
      <span class="stat-label">{{ label }}</span>
      <strong>{{ value }} @if (unit) {<em>{{ unit }}</em>}</strong>
      @if (progress !== null) {
        <div class="mini-progress"><span [style.width.%]="progress"></span></div>
      } @else {
        <small>{{ detail }}</small>
      }
    </article>
  `
})
export class StatCardComponent {
  @Input() icon = 'sparkles-outline';
  @Input() tone = 'purple';
  @Input() label = '';
  @Input() value = '';
  @Input() detail = '';
  @Input() trend = '';
  @Input() caption = '';
  @Input() unit = '';
  @Input() progress: number | null = null;

  constructor() {
    registerUiKitIcons();
  }
}
