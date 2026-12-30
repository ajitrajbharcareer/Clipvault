import { Component } from '@angular/core';

@Component({
  selector: 'app-storage-trend-chart',
  standalone: true,
  template: `
    <article class="glass-panel chart-card trend-card">
      <div class="chart-heading"><div><b>Weekly submissions</b><small>Illustrative form activity · sample data</small></div><span class="chart-total neutral">7 days</span></div>
      <div class="line-chart">
        <div class="line-y-labels"><span>100</span><span>75</span><span>50</span><span>25</span></div>
        <svg viewBox="0 0 600 180" preserveAspectRatio="none" role="img" aria-label="Illustrative line chart of weekly form submissions">
          <defs><linearGradient id="line-fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stop-color="#9588ff" stop-opacity=".28"/><stop offset="100%" stop-color="#9588ff" stop-opacity="0"/></linearGradient></defs>
          <path class="line-area" d="M0,128 C45,121 55,100 100,108 S157,85 200,96 S256,55 300,68 S356,86 400,76 S456,37 500,51 S557,59 600,40 V180 H0 Z"/>
          <path class="line-stroke" d="M0,128 C45,121 55,100 100,108 S157,85 200,96 S256,55 300,68 S356,86 400,76 S456,37 500,51 S557,59 600,40"/>
          <circle cx="0" cy="128" r="5" class="line-point"><title>Monday · 29 submissions</title></circle>
          <circle cx="100" cy="108" r="5" class="line-point"><title>Tuesday · 40 submissions</title></circle>
          <circle cx="200" cy="96" r="5" class="line-point"><title>Wednesday · 47 submissions</title></circle>
          <circle cx="300" cy="68" r="5" class="line-point"><title>Thursday · 62 submissions</title></circle>
          <circle cx="400" cy="76" r="5" class="line-point"><title>Friday · 58 submissions</title></circle>
          <circle cx="500" cy="51" r="5" class="line-point"><title>Saturday · 73 submissions</title></circle>
          <circle cx="600" cy="40" r="6" class="line-end"><title>Sunday · 79 submissions</title></circle>
        </svg>
        <div class="line-x-labels"><span>MON</span><span>TUE</span><span>WED</span><span>THU</span><span>FRI</span><span>SAT</span><span>SUN</span></div>
      </div>
      <div class="chart-legend"><span><i class="legend-dot violet"></i> Sample submissions</span><span>Hover the points for values</span></div>
    </article>
  `
})
export class StorageTrendChartComponent {}
