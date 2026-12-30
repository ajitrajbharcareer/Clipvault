import { Component, ElementRef, ViewChild } from '@angular/core';

@Component({
  selector: 'app-collection-carousel',
  standalone: true,
  template: `
    <article class="glass-panel showcase-carousel">
      <div class="carousel-heading"><div><div class="eyebrow">CURATED FOR YOUR WORKSPACE</div><h3>Cards with a little personality.</h3></div><div class="carousel-controls"><button type="button" aria-label="Scroll cards left" (click)="scroll(-1)">←</button><button type="button" aria-label="Scroll cards right" (click)="scroll(1)">→</button></div></div>
      <div class="card-track" #cardsTrack>
        <article class="showcase-card collection-card"><span class="showcase-tag">COLLECTION</span><div class="collection-art"><i></i><i></i><i></i></div><b>Weekend in color</b><small>24 photos · Updated today</small><span class="card-arrow">↗</span></article>
        <article class="showcase-card audio-collection"><span class="showcase-tag">PLAYLIST</span><div class="playlist-art"><span>♫</span><i></i><i></i><i></i></div><b>Slow mornings</b><small>12 tracks · 48 min</small><span class="card-arrow">↗</span></article>
        <article class="showcase-card project-collection"><span class="showcase-tag">PROJECT</span><div class="project-art"><span>✦</span><b>MAKE<br>ROOM.</b></div><b>Brand explorations</b><small>8 files · In progress</small><span class="card-arrow">↗</span></article>
      </div>
      <div class="carousel-dots"><i class="active"></i><i></i><i></i></div>
    </article>
  `
})
export class CollectionCarouselComponent {
  @ViewChild('cardsTrack') private cardsTrack?: ElementRef<HTMLElement>;

  scroll(direction: -1 | 1): void {
    this.cardsTrack?.nativeElement.scrollBy({ left: direction * 250, behavior: 'smooth' });
  }
}
