import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IonIcon } from '@ionic/angular/standalone';
import { registerUiKitIcons } from './register-ui-kit-icons';

@Component({
  selector: 'app-direct-download-card',
  standalone: true,
  imports: [FormsModule, IonIcon],
  template: `
    <article class="glass-panel download-panel">
      <div class="download-copy"><span class="card-icon purple"><ion-icon name="cloud-download-outline"></ion-icon></span><div><b>Direct media link</b><small>Download or open content you’re authorized to keep.</small></div></div>
      <div class="download-fields">
        <label><span>MEDIA URL</span><input [(ngModel)]="url" type="url" placeholder="https://example.com/video.mp4"></label>
        <label><span>FILE NAME</span><input [(ngModel)]="filename" placeholder="My_video"></label>
        <button class="button button-primary" type="button" (click)="startDownload()"><ion-icon name="cloud-download-outline"></ion-icon> Check link</button>
      </div>
      @if (message) {<p class="message" [class.error]="isError">{{ message }}</p>}
    </article>
  `
})
export class DirectDownloadCardComponent {
  url = '';
  filename = 'My_video';
  message = '';
  isError = false;

  constructor() {
    registerUiKitIcons();
  }

  startDownload(): void {
    this.message = '';
    this.isError = false;
    let parsed: URL;
    try {
      parsed = new URL(this.url.trim());
      if (!['https:', 'http:'].includes(parsed.protocol)) throw new Error('Invalid protocol');
    } catch {
      this.fail('Enter a valid http or https URL.');
      return;
    }

    const host = parsed.hostname.toLowerCase();
    if (host === 'youtube.com' || host.endsWith('.youtube.com') || host === 'youtu.be' || host.endsWith('.youtu.be')) {
      this.fail('YouTube downloads are not supported here. Use YouTube’s official download options or YouTube Studio for your own uploads.');
      return;
    }

    if (!this.filename.trim()) {
      this.fail('Please enter a filename.');
      return;
    }

    const anchor = document.createElement('a');
    anchor.href = parsed.toString();
    anchor.download = this.filename.trim().replace(/[\\/:*?"<>|]/g, '_');
    anchor.rel = 'noopener';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    this.message = 'Download request sent to your browser. The server may choose the final filename or open the media instead.';
  }

  private fail(text: string): void {
    this.isError = true;
    this.message = text;
  }
}
