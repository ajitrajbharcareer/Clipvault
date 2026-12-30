import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IonIcon } from '@ionic/angular/standalone';
import { registerUiKitIcons } from './register-ui-kit-icons';

@Component({
  selector: 'app-slider-progress-card',
  standalone: true,
  imports: [FormsModule, IonIcon],
  template: `
    <article class="glass-panel controls-card">
      <div class="card-heading"><span class="card-icon blue"><ion-icon name="sparkles-outline"></ion-icon></span><span><b>Slider controls</b><small>Range input + live value</small></span></div>
      <div class="slider-label"><span>Preview intensity</span><b>{{ sliderValue }}%</b></div>
      <input class="range-slider" type="range" min="0" max="100" [(ngModel)]="sliderValue" aria-label="Preview intensity">
      <div class="range-labels"><span>Soft</span><span>Studio</span><span>Vivid</span></div>
      <div class="control-divider"></div>
      <div class="progress-title"><span><b>Project progress</b><small>Design system refresh</small></span><strong>72%</strong></div>
      <div class="progress-track"><span style="width: 72%"></span></div>
      <div class="steps-progress"><span class="step-done"></span><span class="step-done"></span><span class="step-done"></span><span></span><span></span></div>
      <div class="card-foot"><span>3 of 5 milestones complete</span><span>On track</span></div>
    </article>
  `
})
export class SliderProgressCardComponent {
  sliderValue = 68;

  constructor() {
    registerUiKitIcons();
  }
}
