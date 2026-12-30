import { Component } from '@angular/core';
import { IonIcon } from '@ionic/angular/standalone';
import { registerUiKitIcons } from './register-ui-kit-icons';

@Component({
  selector: 'app-weekly-activity-chart',
  standalone: true,
  imports: [IonIcon],
  template: `
    <article class="glass-panel chart-card">
      <div class="chart-heading"><div><b>Weekly activity</b><small>Files touched this week</small></div><span class="chart-total">+18.6% <ion-icon name="arrow-up-outline"></ion-icon></span></div>
      <div class="bar-chart" role="img" aria-label="Bar chart showing weekly activity, highest on Saturday">
        @for (item of data; track item.label) {
          <div class="bar-column" tabindex="0" [attr.aria-label]="item.label + ': ' + item.amount + ' files touched. ' + item.details" [attr.title]="item.label + ' · ' + item.amount + ' files touched · ' + item.details">
            <div class="chart-tooltip"><b>{{ item.label }}</b><strong>{{ item.amount }} files</strong><small>{{ item.details }}</small></div>
            <div class="bar-value">{{ item.amount }}</div><div class="bar-slot"><span [style.height.%]="item.amount"></span></div><small>{{ item.label }}</small>
          </div>
        }
      </div>
      <div class="chart-legend"><span><i class="legend-dot violet"></i> Sample activity</span><span>Hover or focus a bar for details</span></div>
    </article>
  `
})
export class WeeklyActivityChartComponent {
  readonly data = [
    { label: 'Mon', amount: 44, details: '18 added · 26 viewed' },
    { label: 'Tue', amount: 68, details: '22 added · 46 viewed' },
    { label: 'Wed', amount: 51, details: '16 added · 35 viewed' },
    { label: 'Thu', amount: 86, details: '31 added · 55 viewed' },
    { label: 'Fri', amount: 62, details: '20 added · 42 viewed' },
    { label: 'Sat', amount: 94, details: '38 added · 56 viewed' },
    { label: 'Sun', amount: 73, details: '24 added · 49 viewed' }
  ];

  constructor() {
    registerUiKitIcons();
  }
}
