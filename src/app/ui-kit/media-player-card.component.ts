import { AfterViewInit, Component, ElementRef, Input, OnChanges, OnDestroy, SimpleChanges, ViewChild } from '@angular/core';
import { IonIcon } from '@ionic/angular/standalone';
import { MediaDownloadService } from './media-download.service';
import { GoogleDriveService } from '../services/google-drive.service';
import { registerUiKitIcons } from './register-ui-kit-icons';

@Component({
  selector: 'app-media-player-card',
  standalone: true,
  imports: [IonIcon],
  template: `
    @if (kind === 'video') {
      <article class="glass-panel video-card">
        <div class="card-heading">
          <span class="card-icon peach"><ion-icon name="videocam-outline"></ion-icon></span>
          <span><b>Video player</b><small>{{ fileName || 'Choose a local video to begin' }}</small></span>
          <div class="video-upload-actions">
            <label class="small-upload"><ion-icon name="videocam-outline"></ion-icon> Record<input #recordVideoInput type="file" accept="video/*" capture="environment" (change)="selectMedia($event)" (cancel)="cancelPendingUploadAfterPick()"></label>
            <label class="small-upload"><ion-icon name="add-outline"></ion-icon> Choose<input #chooseVideoInput type="file" accept="video/*" (change)="selectMedia($event)" (cancel)="cancelPendingUploadAfterPick()"></label>
          </div>
        </div>
        @if (mediaUrl) {
          <video class="video-player" [src]="mediaUrl" controls playsinline></video>
          <div class="media-actions">
            <span class="media-file-name">{{ fileName }}</span>
            <div class="media-action-buttons">
              <button class="small-upload" type="button" [disabled]="isSaving" (click)="downloadMedia()"><ion-icon name="cloud-download-outline"></ion-icon> {{ isSaving ? 'Saving…' : 'Download' }}</button>
              <button class="small-upload" type="button" [disabled]="isUploading" (click)="uploadMedia()"><ion-icon name="cloud-upload-outline"></ion-icon> {{ isUploading ? 'Uploading…' : 'Upload to Drive' }}</button>
            </div>
          </div>
          @if (uploadStatus) {
            <p class="capture-status" [class.error]="uploadError" aria-live="polite">{{ uploadStatus }} @if (driveFileUrl) { <a class="drive-file-link" [href]="driveFileUrl" target="_blank" rel="noopener noreferrer">Open in Drive</a> }</p>
          }
          @if (saveStatus) {
            <p class="capture-status" [class.error]="saveError" aria-live="polite">{{ saveStatus }}</p>
          }
        } @else {
          <div class="video-empty"><div class="play-orb"><ion-icon name="play-outline"></ion-icon></div><span>YOUR VIDEO PREVIEW</span><small>Tap Record for the camera or Choose an existing clip</small></div>
        }
        <div class="media-meta"><span><i class="media-dot"></i> LOCAL MEDIA</span><span>HD PREVIEW</span></div>
      </article>
    } @else {
      <article class="glass-panel music-card">
        <div class="card-heading">
          <span class="card-icon purple"><ion-icon name="musical-notes-outline"></ion-icon></span>
          <span><b>Music player</b><small>{{ fileName || 'Your soundtrack goes here' }}</small></span>
          <label class="small-upload"><ion-icon name="add-outline"></ion-icon> Add track<input #chooseAudioInput type="file" accept="audio/*" [disabled]="isRecording" (change)="selectMedia($event)" (cancel)="cancelPendingUploadAfterPick()"></label>
        </div>
        <div class="album-art"><div class="album-disc"><span></span></div><div class="equalizer"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div></div>
        <div class="track-copy"><b>{{ fileName || 'Golden hour' }}</b><span>{{ fileName ? 'Local audio file' : 'A little demo track card' }}</span></div>
        <audio class="audio-player" [src]="mediaUrl" controls></audio>
        <div class="audio-record-actions">
          @if (isRecording) {
            <button class="small-upload recording-button" type="button" (click)="stopVoiceRecording()"><ion-icon name="stop-circle-outline"></ion-icon> Stop recording</button>
          } @else {
            <button class="small-upload" type="button" [disabled]="isUploading || isStartingRecording" (click)="startVoiceRecording()"><ion-icon name="mic-outline"></ion-icon> {{ isStartingRecording ? 'Starting…' : 'Record voice' }}</button>
          }
          @if (recordStatus) {
            <span class="record-status" [class.error]="recordError" aria-live="polite">{{ recordStatus }}</span>
          }
        </div>
        @if (mediaUrl) {
          <div class="media-actions">
            <span class="media-file-name">{{ fileName }}</span>
            <div class="media-action-buttons">
              <button class="small-upload" type="button" [disabled]="isSaving" (click)="downloadMedia()"><ion-icon name="cloud-download-outline"></ion-icon> {{ isSaving ? 'Saving…' : 'Download' }}</button>
              <button class="small-upload" type="button" [disabled]="isUploading" (click)="uploadMedia()"><ion-icon name="cloud-upload-outline"></ion-icon> {{ isUploading ? 'Uploading…' : 'Upload to Drive' }}</button>
            </div>
          </div>
          @if (uploadStatus) {
            <p class="capture-status" [class.error]="uploadError" aria-live="polite">{{ uploadStatus }} @if (driveFileUrl) { <a class="drive-file-link" [href]="driveFileUrl" target="_blank" rel="noopener noreferrer">Open in Drive</a> }</p>
          }
        }
        @if (saveStatus) {
          <p class="capture-status" [class.error]="saveError" aria-live="polite">{{ saveStatus }}</p>
        }
        <div class="card-foot"><span>Choose an audio file to play it here</span><span>MP3 · WAV · M4A</span></div>
      </article>
    }
  `
})
export class MediaPlayerCardComponent implements AfterViewInit, OnChanges, OnDestroy {
  @Input() kind: 'audio' | 'video' = 'video';
  @Input() recordVideoRequest = 0;
  @Input() chooseVideoRequest = 0;
  @Input() chooseAudioRequest = 0;
  @Input() recordVoiceRequest = 0;
  @Input() stopVoiceRequest = 0;
  @Input() uploadRequest = 0;
  @Input() downloadRequest = 0;
  @Input() uploadAfterPickRequest = 0;
  @Input() uploadAfterRecordRequest = 0;
  @Input() recordDurationMs = 60000;
  @ViewChild('recordVideoInput') private recordVideoInput?: ElementRef<HTMLInputElement>;
  @ViewChild('chooseVideoInput') private chooseVideoInput?: ElementRef<HTMLInputElement>;
  @ViewChild('chooseAudioInput') private chooseAudioInput?: ElementRef<HTMLInputElement>;
  mediaUrl: string | null = null;
  fileName = '';
  isSaving = false;
  isUploading = false;
  saveStatus = '';
  saveError = false;
  uploadStatus = '';
  uploadError = false;
  driveFileUrl: string | null = null;
  private mediaFile: File | null = null;
  private objectUrl: string | null = null;
  private recorder: MediaRecorder | null = null;
  private recordingStream: MediaStream | null = null;
  private recordingChunks: Blob[] = [];
  private recordingTimer?: number;
  private viewReady = false;
  private pendingVoiceActions: string[] = [];
  isRecording = false;
  isStartingRecording = false;
  recordStatus = '';
  recordError = false;
  private uploadAfterPick = false;
  private uploadAfterRecording = false;

  constructor(
    private readonly mediaDownloads: MediaDownloadService,
    private readonly googleDrive: GoogleDriveService
  ) {
    registerUiKitIcons();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['uploadAfterPickRequest']?.currentValue > 0) this.uploadAfterPick = true;
    if (changes['uploadAfterRecordRequest']?.currentValue > 0) this.uploadAfterRecording = true;
    const requestActions: Array<[string, string]> = [
      ['recordVideoRequest', 'record-video'],
      ['chooseVideoRequest', 'choose-video'],
      ['chooseAudioRequest', 'choose-audio'],
      ['recordVoiceRequest', 'record-voice'],
      ['stopVoiceRequest', 'stop-voice'],
      ['uploadRequest', 'upload'],
      ['downloadRequest', 'download']
    ];
    for (const [input, action] of requestActions) {
      if (changes[input]?.currentValue > 0) this.dispatchVoiceAction(action);
    }
  }

  ngAfterViewInit(): void {
    this.viewReady = true;
    for (const action of this.pendingVoiceActions) this.runVoiceAction(action);
    this.pendingVoiceActions = [];
  }

  private dispatchVoiceAction(action: string): void {
    if (!this.viewReady) this.pendingVoiceActions.push(action);
    else this.runVoiceAction(action);
  }

  private runVoiceAction(action: string): void {
    if (action === 'record-video' && this.kind === 'video') this.recordVideoInput?.nativeElement.click();
    else if (action === 'choose-video' && this.kind === 'video') this.chooseVideoInput?.nativeElement.click();
    else if (action === 'choose-audio' && this.kind === 'audio') this.chooseAudioInput?.nativeElement.click();
    else if (action === 'record-voice' && this.kind === 'audio') void this.startVoiceRecording();
    else if (action === 'stop-voice' && this.kind === 'audio') this.stopVoiceRecording();
    else if (action === 'upload') void this.uploadMedia();
    else if (action === 'download') void this.downloadMedia();
  }

  selectMedia(event: Event): void {
    const file = (event.currentTarget as HTMLInputElement).files?.[0];
    if (!file) return;
    this.setMediaFile(file);
    (event.currentTarget as HTMLInputElement).value = '';
    if (this.uploadAfterPick) {
      this.uploadAfterPick = false;
      void this.uploadMedia();
    }
  }

  cancelPendingUploadAfterPick(): void {
    this.uploadAfterPick = false;
  }

  async startVoiceRecording(): Promise<void> {
    if (this.isRecording || this.isStartingRecording) return;
    this.isStartingRecording = true;
    this.recordStatus = '';
    this.recordError = false;
    try {
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
        throw new Error('Voice recording is not supported on this device or browser.');
      }

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      this.recordingStream = stream;
      this.recordingChunks = [];
      const recorder = new MediaRecorder(stream);
      this.recorder = recorder;
      recorder.ondataavailable = event => {
        if (event.data.size > 0) this.recordingChunks.push(event.data);
      };
      recorder.onerror = () => {
        recorder.onstop = null;
        if (this.recordingTimer !== undefined) window.clearTimeout(this.recordingTimer);
        this.recordingTimer = undefined;
        this.recordError = true;
        this.recordStatus = 'Voice recording failed. Please try again.';
        this.isRecording = false;
        this.stopRecordingStream();
      };
      recorder.onstop = () => {
        this.isRecording = false;
        if (this.recordingChunks.length === 0) {
          this.recordError = true;
          this.recordStatus = 'No audio was captured. Please record again.';
          this.uploadAfterRecording = false;
          this.stopRecordingStream();
          return;
        }
        const mimeType = recorder.mimeType || this.recordingChunks[0]?.type || 'audio/webm';
        const extension = mimeType.includes('mp4') ? 'm4a' : mimeType.includes('ogg') ? 'ogg' : 'webm';
        const recordedFile = new File(this.recordingChunks, `clipvault-voice-${Date.now()}.${extension}`, { type: mimeType });
        this.setMediaFile(recordedFile);
        this.recordStatus = 'Voice recording ready. Upload it to Google Drive when you are ready.';
        this.stopRecordingStream();
        if (this.uploadAfterRecording) {
          this.uploadAfterRecording = false;
          void this.uploadMedia();
        }
      };
      recorder.start();
      this.isRecording = true;
      this.recordStatus = 'Recording voice… It will stop automatically when the timer ends.';
      this.recordingTimer = window.setTimeout(() => this.stopVoiceRecording(), this.recordDurationMs);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown microphone error.';
      this.recordError = true;
      this.recordStatus = `Could not start voice recording: ${message}`;
      this.uploadAfterRecording = false;
      this.stopRecordingStream();
    } finally {
      this.isStartingRecording = false;
    }
  }

  stopVoiceRecording(): void {
    if (!this.recorder || !this.isRecording) return;
    if (this.recordingTimer !== undefined) {
      window.clearTimeout(this.recordingTimer);
      this.recordingTimer = undefined;
    }
    this.recorder.stop();
  }

  private setMediaFile(file: File): void {
    if (this.objectUrl) URL.revokeObjectURL(this.objectUrl);
    this.objectUrl = URL.createObjectURL(file);
    this.mediaUrl = this.objectUrl;
    this.fileName = file.name;
    this.mediaFile = file;
    this.saveStatus = '';
    this.saveError = false;
    this.uploadStatus = '';
    this.uploadError = false;
    this.driveFileUrl = null;
    this.recordStatus = '';
    this.recordError = false;
  }

  private stopRecordingStream(): void {
    this.recordingStream?.getTracks().forEach(track => track.stop());
    this.recordingStream = null;
    this.recorder = null;
  }

  async uploadMedia(): Promise<void> {
    if (this.isUploading) return;
    if (!this.mediaFile) {
      this.uploadError = true;
      this.uploadStatus = 'Choose or record media before asking me to upload it.';
      return;
    }
    this.isUploading = true;
    this.uploadError = false;
    this.driveFileUrl = null;
    this.uploadStatus = 'Preparing Google Drive upload…';
    try {
      this.driveFileUrl = await this.googleDrive.uploadFile(this.mediaFile, this.fileName || 'clipvault-media');
      this.uploadStatus = 'Media uploaded to your Google Drive.';
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown upload error.';
      this.uploadError = true;
      this.uploadStatus = `Could not upload the media: ${message}`;
    } finally {
      this.isUploading = false;
    }
  }

  async downloadMedia(): Promise<void> {
    if (this.isSaving) return;
    if (!this.mediaFile) {
      this.saveError = true;
      this.saveStatus = 'Choose or record media before asking me to download it.';
      return;
    }
    this.isSaving = true;
    this.saveError = false;
    this.saveStatus = '';
    try {
      await this.mediaDownloads.download(this.mediaFile, this.fileName || 'clipvault-media');
      this.saveStatus = 'File ready to save or share.';
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown save error.';
      this.saveError = true;
      this.saveStatus = `Could not save the media: ${message}`;
    } finally {
      this.isSaving = false;
    }
  }

  ngOnDestroy(): void {
    if (this.recordingTimer !== undefined) window.clearTimeout(this.recordingTimer);
    if (this.recorder) {
      this.recorder.onstop = null;
      if (this.recorder.state !== 'inactive') this.recorder.stop();
    }
    this.stopRecordingStream();
    if (this.objectUrl) URL.revokeObjectURL(this.objectUrl);
  }
}
