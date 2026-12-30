import { Component } from '@angular/core';

@Component({
  selector: 'app-library-mix-chart',
  standalone: true,
  template: `
    <article class="glass-panel chart-card category-chart-card">
      <div class="chart-heading"><div><b>Library mix</b><small>By file category</small></div><span class="chart-total neutral">SAMPLE</span></div>
      <div class="donut-wrap">
        <div class="donut-chart" role="img" aria-label="Sample file mix: photos 42 percent, video 28 percent, audio 18 percent, documents 12 percent">
          <div class="donut-center"><b>100%</b><small>SAMPLE</small></div>
        </div>
        <div class="donut-legend">
          @for (item of data; track item.label) {
            <div [attr.title]="item.label + ' make up ' + item.amount + ' percent of this sample'"><span><i class="legend-dot {{ item.className }}"></i>{{ item.label }}</span><b>{{ item.amount }}%</b></div>
          }
        </div>
      </div>
      <div class="card-foot"><span><span class="online-dot"></span> Illustrative data</span><span>Hover a category for details</span></div>
    </article>
  `
})
export class LibraryMixChartComponent {
  readonly data = [
    { label: 'Photos', amount: 42, className: 'photos' },
    { label: 'Video', amount: 28, className: 'video' },
    { label: 'Audio', amount: 18, className: 'audio' },
    { label: 'Documents', amount: 12, className: 'docs' }
  ];
}
