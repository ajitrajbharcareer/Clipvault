import { AfterViewInit, Component, ElementRef, Input, OnChanges, OnDestroy, SimpleChanges, ViewChild } from '@angular/core';
import { IonIcon } from '@ionic/angular/standalone';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
import { Capacitor } from '@capacitor/core';
import { MediaDownloadService } from './media-download.service';
import { GoogleDriveService } from '../services/google-drive.service';
import { registerUiKitIcons } from './register-ui-kit-icons';

@Component({
  selector: 'app-camera-card',
  standalone: true,
  imports: [IonIcon],
  template: `
    <article class="glass-panel photo-card">
      <div class="card-heading">
        <span class="card-icon mint"><ion-icon name="camera-outline"></ion-icon></span>
        <span><b>Photo studio</b><small>Camera permission + image preview</small></span>
        <div class="live-actions">
          <span class="live-pill">LIVE</span>
          @if (photoUrl) {
            <button class="live-download" type="button" [disabled]="isSavingPhoto" (click)="downloadPhoto()"><ion-icon name="cloud-download-outline"></ion-icon> {{ isSavingPhoto ? 'Saving…' : 'Download' }}</button>
          }
        </div>
      </div>
      <div class="photo-preview">
        @if (photoUrl) {
          <img [src]="photoUrl" alt="Photo selected from your device">
        } @else {
          <div class="preview-placeholder">
            <span class="preview-sun"></span><span class="preview-hill hill-back"></span><span class="preview-hill hill-front"></span>
            <span class="preview-caption"><ion-icon name="image-outline"></ion-icon> Your photo preview</span>
          </div>
        }
      </div>
      <div class="photo-actions">
        <input #cameraInput class="visually-hidden" type="file" accept="image/*" capture="environment" (change)="selectPhoto($event)">
        <input #photoPicker class="visually-hidden" type="file" accept="image/*" (change)="selectPhoto($event)">
        <button class="button button-primary" type="button" [disabled]="isTakingPhoto" (click)="takePhoto(cameraInput)"><ion-icon name="camera-outline"></ion-icon> {{ isTakingPhoto ? 'Opening camera…' : 'Take a photo' }}</button>
        <button class="icon-button" type="button" (click)="choosePhoto(photoPicker)" aria-label="Choose an image"><ion-icon name="image-outline"></ion-icon></button>
      </div>
      @if (photoUrl) {
        <button class="button button-primary drive-upload-button" type="button" [disabled]="isUploadingPhoto" (click)="uploadPhoto()">
          <ion-icon name="cloud-upload-outline"></ion-icon>{{ isUploadingPhoto ? 'Uploading to Google Drive…' : 'Upload to Google Drive' }}
        </button>
      }
      @if (driveFileUrl) {
        <a class="drive-file-link" [href]="driveFileUrl" target="_blank" rel="noopener noreferrer">Open photo in Google Drive</a>
      }
      @if (cameraStatus) {
        <p class="capture-status" [class.error]="cameraError" aria-live="polite">{{ cameraStatus }}</p>
      }
      <div class="card-foot"><span>Camera picker on supported mobile devices</span><span>JPG · PNG</span></div>
    </article>
  `
})
export class CameraCardComponent implements AfterViewInit, OnChanges, OnDestroy {
  @Input() captureRequest = 0;
  @Input() selfieRequest = 0;
  @Input() choosePhotoRequest = 0;
  @Input() uploadRequest = 0;
  @Input() uploadAfterCaptureRequest = 0;
  @ViewChild('cameraInput') private cameraInput!: ElementRef<HTMLInputElement>;
  @ViewChild('photoPicker') private photoPicker!: ElementRef<HTMLInputElement>;
  photoUrl: string | null = null;
  private photoSource: string | Blob | null = null;
  private photoFileName = 'clipvault-photo.jpg';
  cameraStatus = '';
  cameraError = false;
  isTakingPhoto = false;
  isSavingPhoto = false;
  isUploadingPhoto = false;
  driveFileUrl: string | null = null;
  private objectUrl: string | null = null;
  private capturePending = false;
  private selfiePending = false;
  private choosePhotoPending = false;
  private viewReady = false;
  private uploadAfterCapture = false;

  constructor(
    private readonly mediaDownloads: MediaDownloadService,
    private readonly googleDrive: GoogleDriveService
  ) {
    registerUiKitIcons();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['captureRequest'] && changes['captureRequest'].currentValue > 0) {
      if (this.viewReady) void this.captureHandsFree('environment');
      else this.capturePending = true;
    }
    if (changes['selfieRequest'] && changes['selfieRequest'].currentValue > 0) {
      if (this.viewReady) void this.captureHandsFree('user');
      else this.selfiePending = true;
    }
    if (changes['choosePhotoRequest'] && changes['choosePhotoRequest'].currentValue > 0) {
      if (this.viewReady) void this.choosePhoto(this.photoPicker.nativeElement);
      else this.choosePhotoPending = true;
    }
    if (changes['uploadRequest'] && changes['uploadRequest'].currentValue > 0) {
      if (this.photoSource) void this.uploadPhoto();
      else {
        this.cameraError = true;
        this.cameraStatus = 'Choose or take a photo before asking me to upload it.';
      }
    }
    if (changes['uploadAfterCaptureRequest']?.currentValue > 0) this.uploadAfterCapture = true;
  }

  ngAfterViewInit(): void {
    this.viewReady = true;
    if (this.capturePending) void this.captureHandsFree('environment');
    if (this.selfiePending) void this.captureHandsFree('user');
    if (this.choosePhotoPending) void this.choosePhoto(this.photoPicker.nativeElement);
    this.capturePending = false;
    this.selfiePending = false;
    this.choosePhotoPending = false;
  }

  private async captureHandsFree(facingMode: 'user' | 'environment'): Promise<void> {
    if (this.isTakingPhoto) return;
    this.isTakingPhoto = true;
    this.cameraError = false;
    this.cameraStatus = facingMode === 'user'
      ? 'Opening front camera. Hold still for a moment…'
      : 'Opening camera. Hold still for a moment…';
    let stream: MediaStream | null = null;
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('Camera capture is not supported on this device.');
      }
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: facingMode } },
        audio: false
      });
      const video = document.createElement('video');
      video.muted = true;
      video.playsInline = true;
      video.srcObject = stream;
      await video.play();
      await new Promise<void>((resolve, reject) => {
        if (video.videoWidth > 0 && video.videoHeight > 0) {
          resolve();
          return;
        }
        const timeout = window.setTimeout(() => reject(new Error('Camera did not become ready in time.')), 5000);
        video.onloadedmetadata = () => {
          window.clearTimeout(timeout);
          resolve();
        };
      });
      await new Promise((resolve) => window.setTimeout(resolve, 1200));

      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Could not prepare the photo preview.');
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      const image = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          blob => blob ? resolve(blob) : reject(new Error('Could not capture an image from the camera.')),
          'image/jpeg',
          0.92
        );
      });
      const prefix = facingMode === 'user' ? 'clipvault-selfie' : 'clipvault-photo';
      this.setSelectedPhoto(new File([image], `${prefix}-${Date.now()}.jpg`, { type: 'image/jpeg' }));
      this.cameraStatus = facingMode === 'user' ? 'Selfie captured hands-free.' : 'Photo captured hands-free.';
      if (this.uploadAfterCapture) {
        this.uploadAfterCapture = false;
        await this.uploadPhoto();
      }
    } catch (error) {
      this.uploadAfterCapture = false;
      const message = error instanceof Error ? error.message : 'Unknown camera error.';
      this.cameraError = true;
      this.cameraStatus = `Could not capture the photo: ${message}`;
    } finally {
      stream?.getTracks().forEach(track => track.stop());
      this.isTakingPhoto = false;
    }
  }

  async choosePhoto(photoPicker: HTMLInputElement): Promise<void> {
    if (!Capacitor.isNativePlatform()) {
      photoPicker.click();
      return;
    }

    this.isTakingPhoto = true;
    this.cameraStatus = '';
    this.cameraError = false;
    try {
      const photo = await Camera.getPhoto({
        quality: 90,
        resultType: CameraResultType.Uri,
        source: CameraSource.Photos
      });
      this.setCapturedPhoto(photo);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown photo picker error.';
      this.cameraError = true;
      this.cameraStatus = `Could not choose a photo: ${message}`;
    } finally {
      this.isTakingPhoto = false;
    }
  }

  async takePhoto(cameraInput: HTMLInputElement): Promise<void> {
    if (!Capacitor.isNativePlatform()) {
      cameraInput.click();
      return;
    }

    this.isTakingPhoto = true;
    this.cameraStatus = '';
    this.cameraError = false;
    try {
      const permission = await Camera.requestPermissions({ permissions: ['camera'] });
      if (permission.camera !== 'granted') {
        this.cameraError = true;
        this.cameraStatus = 'Camera permission was not granted. Enable camera access in app settings to take a photo.';
        return;
      }

      const photo = await Camera.getPhoto({
        quality: 90,
        resultType: CameraResultType.Uri,
        source: CameraSource.Camera
      });
      this.setCapturedPhoto(photo);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown camera error.';
      this.cameraError = true;
      this.cameraStatus = `Could not take a photo: ${message}`;
    } finally {
      this.isTakingPhoto = false;
    }
  }

  private setCapturedPhoto(photo: { webPath?: string; path?: string; format?: string }): void {
    if (!photo.webPath) throw new Error('The photo picker did not return a viewable photo.');
    this.photoUrl = photo.webPath;
    this.photoSource = photo.path || photo.webPath;
    this.driveFileUrl = null;
    const extension = photo.format === 'jpeg' ? 'jpg' : photo.format;
    this.photoFileName = `clipvault-photo.${extension || 'jpg'}`;
    this.cameraStatus = 'Photo ready to preview.';
    this.cameraError = false;
  }

  selectPhoto(event: Event): void {
    const file = (event.currentTarget as HTMLInputElement).files?.[0];
    if (!file) return;
    this.setSelectedPhoto(file);
    (event.currentTarget as HTMLInputElement).value = '';
  }

  private setSelectedPhoto(file: File): void {
    if (this.objectUrl) URL.revokeObjectURL(this.objectUrl);
    this.objectUrl = URL.createObjectURL(file);
    this.photoUrl = this.objectUrl;
    this.photoSource = file;
    this.driveFileUrl = null;
    this.photoFileName = file.name || this.photoFileName;
    this.cameraStatus = 'Photo selected and ready to preview.';
    this.cameraError = false;
  }

  async uploadPhoto(): Promise<void> {
    if (!this.photoUrl || this.isUploadingPhoto) return;
    this.isUploadingPhoto = true;
    this.cameraError = false;
    this.driveFileUrl = null;
    this.cameraStatus = 'Preparing Google Drive upload…';
    try {
      this.driveFileUrl = await this.googleDrive.uploadPhoto(this.photoUrl, this.photoFileName);
      this.cameraStatus = 'Photo uploaded to your Google Drive.';
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown upload error.';
      this.cameraError = true;
      this.cameraStatus = `Could not upload the photo: ${message}`;
    } finally {
      this.isUploadingPhoto = false;
    }
  }

  async downloadPhoto(): Promise<void> {
    if (!this.photoSource || this.isSavingPhoto) return;
    this.isSavingPhoto = true;
    this.cameraError = false;
    try {
      await this.mediaDownloads.download(this.photoSource, this.photoFileName);
      this.cameraStatus = Capacitor.isNativePlatform()
        ? 'Photo ready in the system save/share menu.'
        : 'Photo download started.';
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown save error.';
      this.cameraError = true;
      this.cameraStatus = `Could not save the photo: ${message}`;
    } finally {
      this.isSavingPhoto = false;
    }
  }

  ngOnDestroy(): void {
    if (this.objectUrl) URL.revokeObjectURL(this.objectUrl);
  }
}
