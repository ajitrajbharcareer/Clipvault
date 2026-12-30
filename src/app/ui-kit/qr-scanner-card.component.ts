import { Component, EventEmitter, Input, OnChanges, Output, SimpleChanges } from '@angular/core';
import { Capacitor } from '@capacitor/core';
import { IonIcon } from '@ionic/angular/standalone';
import { BarcodeFormat, BarcodeScanner } from '@capacitor-mlkit/barcode-scanning';

@Component({
  selector: 'app-qr-scanner-card',
  standalone: true,
  imports: [IonIcon],
  template: `
    <article class="glass-panel qr-scanner-card">
      <div class="card-heading">
        <span class="card-icon purple"><ion-icon name="scan-outline"></ion-icon></span>
        <span><b>QR scanner</b><small>Scan a code with your camera</small></span>
      </div>
      <div class="qr-scanner-preview" aria-hidden="true">
        <span class="qr-corner corner-top-left"></span><span class="qr-corner corner-top-right"></span>
        <span class="qr-corner corner-bottom-left"></span><span class="qr-scan-line"></span>
        <ion-icon name="qr-code-outline"></ion-icon>
      </div>
      <button class="button button-primary qr-scan-button" type="button" [disabled]="!isAndroid || isScanning" (click)="scan()">
        <ion-icon name="scan-outline"></ion-icon>
        {{ isScanning ? 'Opening scanner…' : isAndroid ? 'Scan QR code' : 'Available in Android app' }}
      </button>
      @if (status) { <p class="qr-scan-status" aria-live="polite">{{ status }}</p> }
      @if (error) { <p class="qr-scan-status error" role="alert">{{ error }}</p> }
      @if (result) {
        <div class="qr-scan-result">
          <b>Scanned content</b>
          <p>{{ result }}</p>
        </div>
      }
    </article>
  `
})
export class QrScannerCardComponent implements OnChanges {
  @Input() autoStart = false;
  @Input() scanRequest = 0;
  @Output() scanFinished = new EventEmitter<void>();

  readonly isAndroid = Capacitor.getPlatform() === 'android';
  isScanning = false;
  status = '';
  error = '';
  result = '';

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['autoStart']?.currentValue === true || changes['scanRequest']?.currentValue > 0) {
      void this.scan();
    }
  }

  async scan(): Promise<void> {
    if (!this.isAndroid || this.isScanning) return;

    this.isScanning = true;
    this.status = '';
    this.error = '';
    this.result = '';

    try {
      const { supported } = await BarcodeScanner.isSupported();
      if (!supported) {
        this.error = 'QR scanning is not supported on this device.';
        return;
      }

      const { available } = await BarcodeScanner.isGoogleBarcodeScannerModuleAvailable();
      if (!available) {
        await BarcodeScanner.installGoogleBarcodeScannerModule();
        this.status = 'Google Play is setting up the scanner. Tap Scan QR code again when setup finishes.';
        return;
      }

      const { barcodes } = await BarcodeScanner.scan({
        formats: [BarcodeFormat.QrCode],
        autoZoom: true
      });
      this.result = barcodes[0]?.rawValue ?? '';
      this.status = this.result ? 'QR code scanned successfully.' : 'No QR code was scanned.';
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown scanner error.';
      this.error = `Could not scan this QR code: ${message}`;
    } finally {
      this.isScanning = false;
      this.scanFinished.emit();
    }
  }
}
