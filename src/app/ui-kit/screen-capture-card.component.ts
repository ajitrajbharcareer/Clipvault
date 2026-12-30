import { Component, Input, OnChanges, SimpleChanges } from '@angular/core';
import { IonIcon } from '@ionic/angular/standalone';
import { Capacitor } from '@capacitor/core';
import { Screenshot } from '@capawesome/capacitor-screenshot';
import { MediaDownloadService } from './media-download.service';
import { registerUiKitIcons } from './register-ui-kit-icons';

@Component({
  selector: 'app-screen-capture-card',
  standalone: true,
  imports: [IonIcon],
  template: `
    <article class="glass-panel screenshot-card">
      <div class="card-heading">
        <span class="card-icon blue"><ion-icon name="scan-outline"></ion-icon></span>
        <span><b>Screen capture</b><small>Capture this app on web or mobile</small></span>
      </div>
      <div class="screenshot-preview">
        @if (captureUrl) {
          <img [src]="captureUrl" alt="Captured screen preview">
        } @else {
          <div class="screen-mock"><div class="screen-top"><i></i><i></i><i></i><span>clipvault.app</span></div><div class="screen-gradient"><b>YOUR NEXT<br>GREAT IDEA.</b><span></span></div></div>
        }
      </div>
      <p class="capture-status" [class.error]="isError" aria-live="polite">{{ status }}</p>
      <div class="photo-actions">
        <button class="button button-primary" type="button" [disabled]="isCapturing" (click)="captureScreen()"><ion-icon name="scan-outline"></ion-icon> {{ isCapturing ? 'Capturing…' : 'Capture screen' }}</button>
        @if (captureUrl) {
          <button class="button button-quiet" type="button" [disabled]="isSaving" (click)="downloadCapture()"><ion-icon name="cloud-download-outline"></ion-icon> {{ isSaving ? 'Saving…' : 'Save screenshot' }}</button>
        }
      </div>
    </article>
  `
})
export class ScreenCaptureCardComponent implements OnChanges {
  @Input() captureRequest = 0;
  @Input() saveRequest = 0;
  @Input() captureAndSaveRequest = 0;
  captureUrl: string | null = null;
  private captureSource: string | null = null;
  status = 'Capture a screenshot of this app on web, Android, or iOS.';
  isCapturing = false;
  isSaving = false;
  isError = false;
  private saveAfterCapture = false;
  readonly isNative = Capacitor.isNativePlatform();

  constructor(private readonly mediaDownloads: MediaDownloadService) {
    registerUiKitIcons();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['captureAndSaveRequest']?.currentValue > 0) this.saveAfterCapture = true;
    if (changes['captureRequest']?.currentValue > 0) void this.captureScreen();
    if (changes['saveRequest']?.currentValue > 0) void this.downloadCapture();
  }

  async captureScreen(): Promise<void> {
    this.isCapturing = true;
    this.isError = false;
    this.status = 'Capturing the current app screen…';
    try {
      const { uri } = await Screenshot.take();
      if (!uri) throw new Error('The screenshot service returned an empty image path.');
      this.captureSource = uri;
      this.captureUrl = this.isNative ? Capacitor.convertFileSrc(uri) : uri;
      this.status = this.isNative
        ? 'Screenshot captured on this device.'
        : 'Screenshot captured. Preview it or save the image.';
      if (this.saveAfterCapture) {
        this.saveAfterCapture = false;
        await this.downloadCapture();
      }
    } catch (error) {
      this.saveAfterCapture = false;
      const message = error instanceof Error ? error.message : 'Unknown capture error.';
      this.isError = true;
      this.status = `Could not capture the screen: ${message}`;
    } finally {
      this.isCapturing = false;
    }
  }

  async downloadCapture(): Promise<void> {
    const source = this.captureSource ?? this.captureUrl;
    if (!source || this.isSaving) return;
    this.isSaving = true;
    this.isError = false;
    try {
      const extension = this.isNative ? 'jpg' : 'png';
      await this.mediaDownloads.download(source, `screen-capture.${extension}`);
      this.status = this.isNative
        ? 'Screenshot ready in the system save/share menu.'
        : 'Screenshot download started.';
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown save error.';
      this.isError = true;
      this.status = `Could not save the screenshot: ${message}`;
    } finally {
      this.isSaving = false;
    }
  }
}
