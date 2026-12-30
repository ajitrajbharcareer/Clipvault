import { Component, OnDestroy } from '@angular/core';
import { IonIcon } from '@ionic/angular/standalone';
import { registerUiKitIcons } from './register-ui-kit-icons';

@Component({
  selector: 'app-clock-card',
  standalone: true,
  imports: [IonIcon],
  template: `
    <article class="surface-card clock-card">
      <div class="clock-card-top">
        <div><span class="eyebrow-label">YOUR LOCAL TIME</span><h2>Time, right now.</h2></div>
        <span class="live-status"><i></i> LIVE</span>
      </div>
      <div class="clock-content">
        <div class="digital-clock">
          <time [attr.datetime]="now.toISOString()">{{ displayTime }}</time>
          <p>{{ displayDate }}</p>
          <span><ion-icon name="location-outline"></ion-icon> Device local timezone</span>
        </div>
        <div class="watch-face" role="img" [attr.aria-label]="'Analog clock showing ' + displayTime">
          <span class="watch-marker marker-twelve">12</span><span class="watch-marker marker-three">3</span>
          <span class="watch-marker marker-six">6</span><span class="watch-marker marker-nine">9</span>
          <i class="watch-hand watch-hour" [style.transform]="'rotate(' + hourRotation + 'deg)'"></i>
          <i class="watch-hand watch-minute" [style.transform]="'rotate(' + minuteRotation + 'deg)'"></i>
          <i class="watch-hand watch-second" [style.transform]="'rotate(' + secondRotation + 'deg)'"></i>
          <i class="watch-pin"></i>
        </div>
      </div>
    </article>
  `
})
export class ClockCardComponent implements OnDestroy {
  now = new Date();
  private readonly timer = window.setInterval(() => {
    this.now = new Date();
  }, 1000);

  constructor() {
    registerUiKitIcons();
  }

  get displayTime(): string {
    return this.now.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  }

  get displayDate(): string {
    return this.now.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
  }

  get hourRotation(): number {
    return (this.now.getHours() % 12) * 30 + this.now.getMinutes() * 0.5;
  }

  get minuteRotation(): number {
    return this.now.getMinutes() * 6 + this.now.getSeconds() * 0.1;
  }

  get secondRotation(): number {
    return this.now.getSeconds() * 6;
  }

  ngOnDestroy(): void {
    window.clearInterval(this.timer);
  }
}
