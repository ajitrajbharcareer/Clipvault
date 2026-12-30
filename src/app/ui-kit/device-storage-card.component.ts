import { Component, EventEmitter, Input, OnChanges, OnInit, Output, SimpleChanges } from '@angular/core';
import { Capacitor } from '@capacitor/core';
import { IonIcon } from '@ionic/angular/standalone';
import { DeviceStorageService, DeviceStorageSnapshot } from './device-storage.service';
import { registerUiKitIcons } from './register-ui-kit-icons';

@Component({
  selector: 'app-device-storage-card',
  standalone: true,
  imports: [IonIcon],
  template: `
    <article class="surface-card device-storage-card" [class.storage-card-detailed]="detailed">
      <div class="panel-heading">
        <div class="panel-heading-icon storage-icon"><ion-icon name="hardware-chip-outline"></ion-icon></div>
        <div><h2>Device storage</h2><p>OS-reported capacity for this phone</p></div>
        @if (snapshot) {
          <span class="live-status"><i></i> LIVE</span>
        }
      </div>

      @if (isLoading) {
        <div class="storage-message" aria-live="polite">Reading storage from your device…</div>
      } @else if (errorMessage) {
        <div class="storage-message storage-error" role="status">{{ errorMessage }}</div>
      } @else if (snapshot) {
        <div class="storage-body">
          <div
            class="storage-ring"
            [style.background]="ringBackground"
            role="img"
            [attr.aria-label]="usedPercent + ' percent of device storage used'"
          >
            <div class="storage-ring-center"><b>{{ usedPercent }}<small>%</small></b><span>used</span></div>
          </div>
          <div class="storage-values">
            <div><span><i class="used-key"></i> Used</span><strong>{{ formatBytes(snapshot.usedBytes) }}</strong></div>
            <div><span><i class="free-key"></i> Available</span><strong>{{ formatBytes(snapshot.freeBytes) }}</strong></div>
            <div><span>Total capacity</span><strong>{{ formatBytes(snapshot.totalBytes) }}</strong></div>
          </div>
        </div>
        <p class="storage-footnote">These values come from the operating system. ClipVault does not scan other apps’ private files.</p>
      }

      <div class="storage-actions">
        @if (detailed) {
          <button class="text-action" type="button" [disabled]="isLoading" (click)="loadStorage()">
            <ion-icon name="refresh-outline"></ion-icon> Refresh device details
          </button>
        } @else {
          <button class="text-action" type="button" (click)="openDetails.emit()">
            View storage details <ion-icon name="arrow-forward-outline"></ion-icon>
          </button>
        }
        @if (!isNative) { <span class="platform-note">Native app required for device-wide totals</span> }
      </div>
    </article>
  `
})
export class DeviceStorageCardComponent implements OnChanges, OnInit {
  @Input() detailed = false;
  @Input() refreshRequest = 0;
  @Output() readonly openDetails = new EventEmitter<void>();

  readonly isNative = Capacitor.isNativePlatform();
  snapshot: DeviceStorageSnapshot | null = null;
  isLoading = false;
  errorMessage = '';

  constructor(private readonly storage: DeviceStorageService) {
    registerUiKitIcons();
  }

  ngOnInit(): void {
    void this.loadStorage();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['refreshRequest']?.currentValue > 0 && !changes['refreshRequest'].firstChange) {
      void this.loadStorage();
    }
  }

  get usedPercent(): number {
    if (!this.snapshot) return 0;
    return Math.min(100, Math.round((this.snapshot.usedBytes / this.snapshot.totalBytes) * 100));
  }

  get ringBackground(): string {
    return `conic-gradient(#4c62e8 ${this.usedPercent}%, #e8ecf5 ${this.usedPercent}% 100%)`;
  }

  async loadStorage(): Promise<void> {
    this.isLoading = true;
    this.errorMessage = '';
    try {
      this.snapshot = await this.storage.getSnapshot();
    } catch (error) {
      this.snapshot = null;
      this.errorMessage = error instanceof Error ? error.message : 'Could not read device storage.';
    } finally {
      this.isLoading = false;
    }
  }

  formatBytes(bytes: number): string {
    const gibibytes = bytes / 1024 ** 3;
    return `${new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 }).format(gibibytes)} GB`;
  }
}
