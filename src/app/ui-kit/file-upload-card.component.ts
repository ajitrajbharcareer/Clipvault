import { AfterViewInit, Component, ElementRef, Input, OnChanges, SimpleChanges, ViewChild } from '@angular/core';
import { IonIcon } from '@ionic/angular/standalone';
import { GoogleDriveService } from '../services/google-drive.service';
import { registerUiKitIcons } from './register-ui-kit-icons';

@Component({
  selector: 'app-file-upload-card',
  standalone: true,
  imports: [IonIcon],
  template: `
    <article class="glass-panel upload-card">
      <div class="card-heading">
        <span class="card-icon purple"><ion-icon name="cloud-upload-outline"></ion-icon></span>
        <span><b>File upload</b><small>Upload files directly to Google Drive</small></span>
        <button class="dots-button" type="button" (click)="filePicker.click()" aria-label="Browse files">•••</button>
      </div>
      <label class="dropzone" for="ui-kit-file-picker" (dragover)="allowDrop($event)" (drop)="handleDrop($event)">
        <span class="drop-icon"><ion-icon name="cloud-upload-outline"></ion-icon></span>
        <b>Drop a file here</b><span>or browse from your device</span>
        <small>Images, audio, video · up to 100 MB</small>
        <input #filePicker id="ui-kit-file-picker" type="file" (change)="handleSelection($event)" (cancel)="cancelPendingUpload()">
      </label>
      <div class="upload-row">
        <span class="file-type-icon"><ion-icon name="image-outline"></ion-icon></span>
        <span class="upload-file-copy"><b>{{ fileName || 'Your file will appear here' }}</b><small>{{ fileName ? 'Ready to use on this device' : 'Choose a file to preview the upload state.' }}</small></span>
        <b class="upload-percent">{{ progress }}%</b>
      </div>
      <div class="progress-track"><span [style.width.%]="progress"></span></div>
      @if (selectedFile) {
        <button class="button button-primary drive-upload-button" type="button" [disabled]="isUploading" (click)="uploadSelectedFile()">
          <ion-icon name="cloud-upload-outline"></ion-icon>{{ isUploading ? 'Uploading…' : 'Upload to Google Drive' }}
        </button>
      }
      @if (uploadStatus) {
        <p class="capture-status" [class.error]="uploadError" role="status">{{ uploadStatus }}</p>
      }
      @if (driveFileUrl) {
        <a class="drive-file-link" [href]="driveFileUrl" target="_blank" rel="noopener noreferrer">Open file in Google Drive</a>
      }
      <div class="card-foot"><span><span class="online-dot"></span> File uploads directly to your Drive</span><span>Private by default</span></div>
    </article>
  `
})
export class FileUploadCardComponent implements AfterViewInit, OnChanges {
  @Input() pickerRequest = 0;
  @Input() uploadAfterPickRequest = 0;
  @ViewChild('filePicker') private filePicker!: ElementRef<HTMLInputElement>;
  fileName = '';
  progress = 0;
  selectedFile: File | null = null;
  isUploading = false;
  uploadStatus = '';
  uploadError = false;
  driveFileUrl: string | null = null;
  private viewReady = false;
  private pickerPending = false;
  private uploadAfterPick = false;

  constructor(private readonly googleDrive: GoogleDriveService) {
    registerUiKitIcons();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['pickerRequest'] && changes['pickerRequest'].currentValue > 0) {
      if (this.viewReady) this.filePicker.nativeElement.click();
      else this.pickerPending = true;
    }
    if (changes['uploadAfterPickRequest'] && changes['uploadAfterPickRequest'].currentValue > 0) {
      this.uploadAfterPick = true;
    }
  }

  ngAfterViewInit(): void {
    this.viewReady = true;
    if (this.pickerPending) this.filePicker.nativeElement.click();
    this.pickerPending = false;
  }

  allowDrop(event: DragEvent): void {
    event.preventDefault();
  }

  handleDrop(event: DragEvent): void {
    event.preventDefault();
    const file = event.dataTransfer?.files[0];
    if (file) this.setFile(file);
  }

  handleSelection(event: Event): void {
    const file = (event.currentTarget as HTMLInputElement).files?.[0];
    if (file) {
      this.setFile(file);
      if (this.uploadAfterPick) void this.uploadSelectedFile();
    }
    this.uploadAfterPick = false;
    (event.currentTarget as HTMLInputElement).value = '';
  }

  cancelPendingUpload(): void {
    this.uploadAfterPick = false;
  }

  private setFile(file: File): void {
    this.selectedFile = file;
    this.fileName = file.name;
    this.progress = 100;
    this.uploadStatus = '';
    this.uploadError = false;
    this.driveFileUrl = null;
  }

  async uploadSelectedFile(): Promise<void> {
    if (!this.selectedFile || this.isUploading) return;
    this.isUploading = true;
    this.uploadError = false;
    this.driveFileUrl = null;
    this.uploadStatus = 'Preparing Google Drive upload…';
    try {
      this.driveFileUrl = await this.googleDrive.uploadFile(this.selectedFile, this.fileName);
      this.uploadStatus = 'File uploaded to your Google Drive.';
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown upload error.';
      this.uploadError = true;
      this.uploadStatus = `Could not upload the file: ${message}`;
    } finally {
      this.isUploading = false;
    }
  }
}
