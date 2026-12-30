import { Component, NgZone, OnDestroy, OnInit } from '@angular/core';
import { App } from '@capacitor/app';
import { SpeechRecognition } from '@capacitor-community/speech-recognition';
import { IonContent, IonHeader, IonIcon, IonToolbar } from '@ionic/angular/standalone';
import { Capacitor, type PluginListenerHandle } from '@capacitor/core';
import { DataExportService } from '../ui-kit/data-export.service';
import {
  AdShowcaseComponent,
  CameraCardComponent,
  ClockCardComponent,
  CollectionCarouselComponent,
  DeviceStorageCardComponent,
  DirectDownloadCardComponent,
  ExportButtonComponent,
  FileUploadCardComponent,
  FormShowcaseComponent,
  LibraryMixChartComponent,
  LiveClassroomCardComponent,
  MediaPlayerCardComponent,
  QuickActionsCardComponent,
  QrScannerCardComponent,
  registerUiKitIcons,
  ScreenCaptureCardComponent,
  SliderProgressCardComponent,
  StorageTrendChartComponent,
  TableShowcaseComponent,
  WeeklyActivityChartComponent
} from '../ui-kit';

type SectionId = 'overview' | 'storage' | 'files' | 'media' | 'live' | 'charts' | 'forms' | 'tables' | 'ads' | 'components';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [
    IonContent,
    IonHeader,
    IonToolbar,
    IonIcon,
    AdShowcaseComponent,
    CameraCardComponent,
    ClockCardComponent,
    CollectionCarouselComponent,
    DeviceStorageCardComponent,
    DirectDownloadCardComponent,
    ExportButtonComponent,
    FileUploadCardComponent,
    FormShowcaseComponent,
    LibraryMixChartComponent,
    LiveClassroomCardComponent,
    MediaPlayerCardComponent,
    QuickActionsCardComponent,
    QrScannerCardComponent,
    ScreenCaptureCardComponent,
    SliderProgressCardComponent,
    StorageTrendChartComponent,
    TableShowcaseComponent,
    WeeklyActivityChartComponent
  ],
  templateUrl: './home.page.html'
})
export class HomePage implements OnInit, OnDestroy {
  readonly isNative = Capacitor.isNativePlatform();
  readonly isAndroid = Capacitor.getPlatform() === 'android';
  readonly sections: { id: SectionId; label: string; title: string; description: string; icon: string; group: string }[] = [
    { id: 'overview', label: 'Home', title: 'Home', description: 'Your device, files, and activity at a glance.', icon: 'grid-outline', group: 'Workspace' },
    { id: 'storage', label: 'Device storage', title: 'Device storage', description: 'Live capacity reported by the Android or iOS operating system.', icon: 'hardware-chip-outline', group: 'Workspace' },
    { id: 'files', label: 'Files & capture', title: 'Files & capture', description: 'Upload a local file, take a photo, or capture this app screen.', icon: 'cloud-upload-outline', group: 'Library' },
    { id: 'media', label: 'Media players', title: 'Media players', description: 'Record or choose a video, preview it, and explore local media controls.', icon: 'play-circle-outline', group: 'Library' },
    { id: 'live', label: 'Live classroom', title: 'Live classroom', description: 'Start a live class, preview your camera, and invite people to join.', icon: 'videocam-outline', group: 'Library' },
    { id: 'charts', label: 'Charts & data', title: 'Charts & data', description: 'Readable sample charts with values and context on hover or focus.', icon: 'bar-chart-outline', group: 'Insights' },
    { id: 'forms', label: 'Forms', title: 'Forms & submissions', description: 'Validated application and contact form patterns. Demo submissions stay local.', icon: 'document-text-outline', group: 'Workspace' },
    { id: 'tables', label: 'Tables', title: 'Tables & records', description: 'Search, filter, sort, paginate, and export a sample applicant list.', icon: 'people-outline', group: 'Insights' },
    { id: 'ads', label: 'Ad formats', title: 'Ad format studio', description: 'Explore the native AdMob formats supported by this Capacitor plugin.', icon: 'megaphone-outline', group: 'Monetization' },
    { id: 'components', label: 'Components', title: 'UI components', description: 'Reusable controls, carousels, quick actions, and export patterns.', icon: 'layers-outline', group: 'Library' }
  ];
  readonly primaryMobileSections: SectionId[] = ['overview', 'files', 'charts', 'forms', 'tables'];
  readonly extraMobileSections: SectionId[] = ['storage', 'media', 'live', 'ads', 'components'];
  activeTab: SectionId = 'overview';
  mobileMoreOpen = false;
  autoStartQrScanner = false;
  isLaunching = true;
  isVoiceAssistantOpen = false;
  isListening = false;
  voiceQuestion = '';
  voiceAnswer = 'How can I help you?';
  voiceError = false;
  scannerRequest = 0;
  photoCaptureRequest = 0;
  selfieRequest = 0;
  photoPickerRequest = 0;
  photoUploadRequest = 0;
  photoUploadAfterCaptureRequest = 0;
  filePickerRequest = 0;
  fileUploadRequest = 0;
  screenCaptureRequest = 0;
  screenshotSaveRequest = 0;
  screenshotCaptureAndSaveRequest = 0;
  storageRefreshRequest = 0;
  videoRecordRequest = 0;
  videoChooseRequest = 0;
  videoUploadRequest = 0;
  videoDownloadRequest = 0;
  videoUploadAfterPickRequest = 0;
  audioChooseRequest = 0;
  audioRecordRequest = 0;
  audioStopRequest = 0;
  audioUploadRequest = 0;
  audioDownloadRequest = 0;
  audioUploadAfterPickRequest = 0;
  audioUploadAfterRecordRequest = 0;
  audioRecordDurationMs = 60000;
  tableSearchTerm = '';
  tableSearchRequest = 0;
  openTableMatch = false;
  tableVoiceAction = '';
  tableVoiceActionRequest = 0;
  googleAuthAction = '';
  googleAuthActionRequest = 0;
  liveRoomId = '';
  private appUrlOpenListener?: PluginListenerHandle;
  private voiceResultListener?: PluginListenerHandle;
  private voiceStateListener?: PluginListenerHandle;
  private voiceResultTimer?: number;
  private voiceCommandTimer?: number;
  private voiceCommandHandled = false;
  private voiceSessionId = 0;

  constructor(
    private readonly dataExport: DataExportService,
    private readonly ngZone: NgZone
  ) {
    registerUiKitIcons();
    if (typeof window === 'undefined' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.isLaunching = false;
      return;
    }
    window.setTimeout(() => this.isLaunching = false, 1350);
  }

  ngOnInit(): void {
    if (this.isAndroid) void this.registerShortcutListener();
  }

  ngOnDestroy(): void {
    if (typeof window !== 'undefined') window.speechSynthesis?.cancel();
    this.stopVoiceRecognition();
    if (this.appUrlOpenListener) {
      void this.appUrlOpenListener.remove().catch((error: unknown) => {
        console.error('Could not remove the app shortcut listener.', error);
      });
    }
  }

  onQrScanFinished(): void {
    this.autoStartQrScanner = false;
  }

  get activeSection() {
    return this.sections.find((section) => section.id === this.activeTab) ?? this.sections[0];
  }

  selectTab(id: string): void {
    const section = this.sections.find((item) => item.id === id);
    if (!section) return;
    if (this.activeTab !== section.id) this.clearPendingActionRequests();
    this.activeTab = section.id;
    this.mobileMoreOpen = false;
  }

  toggleMoreMenu(): void {
    this.mobileMoreOpen = !this.mobileMoreOpen;
  }

  isActive(id: string): boolean {
    return this.activeTab === id;
  }

  sectionById(id: string) {
    return this.sections.find((section) => section.id === id);
  }

  openVoiceAssistant(): void {
    if (this.isVoiceAssistantOpen) return;
    const sessionId = ++this.voiceSessionId;
    this.isVoiceAssistantOpen = true;
    this.voiceQuestion = '';
    this.voiceAnswer = 'How can I help you?';
    this.voiceCommandHandled = false;
    window.setTimeout(() => {
      if (this.isVoiceAssistantOpen && sessionId === this.voiceSessionId) {
        void this.listenToVoiceAssistant(sessionId);
      }
    });
  }

  closeVoiceAssistant(): void {
    this.voiceSessionId++;
    this.isVoiceAssistantOpen = false;
    this.stopVoiceRecognition();
  }

  async listenToVoiceAssistant(sessionId = this.voiceSessionId): Promise<void> {
    if (this.isListening || sessionId !== this.voiceSessionId || !this.isVoiceAssistantOpen) return;
    this.voiceError = false;
    this.voiceQuestion = '';
    this.voiceCommandHandled = false;
    if (!this.isNative) {
      this.voiceError = true;
      this.voiceAnswer = 'Voice assistant is available in the Android app, not the browser preview.';
      return;
    }

    this.isListening = true;
    try {
      const { available } = await SpeechRecognition.available();
      if (sessionId !== this.voiceSessionId || !this.isVoiceAssistantOpen) return;
      if (!available) throw new Error('Speech recognition is not available on this device.');

      const permission = await SpeechRecognition.checkPermissions();
      const granted = permission.speechRecognition === 'granted'
        ? permission
        : await SpeechRecognition.requestPermissions();
      if (sessionId !== this.voiceSessionId || !this.isVoiceAssistantOpen) return;
      if (granted.speechRecognition !== 'granted') {
        throw new Error('Microphone permission was not granted. Enable it in app settings to use voice help.');
      }

      const resultListener = await SpeechRecognition.addListener('partialResults', ({ matches }) => {
        this.ngZone.run(() => {
          if (sessionId !== this.voiceSessionId || !this.isVoiceAssistantOpen) return;
          const transcript = matches[0]?.trim();
          if (!transcript) return;
          this.voiceQuestion = transcript;
          this.scheduleVoiceCommand(1500, sessionId);
        });
      });
      if (sessionId !== this.voiceSessionId || !this.isVoiceAssistantOpen) {
        await resultListener.remove();
        return;
      }
      this.voiceResultListener = resultListener;
      const stateListener = await SpeechRecognition.addListener('listeningState', ({ status }) => {
        this.ngZone.run(() => {
          if (sessionId !== this.voiceSessionId || !this.isVoiceAssistantOpen) return;
          if (status === 'started') {
            this.isListening = true;
            this.voiceAnswer = 'Listening… say a command.';
          } else {
            this.scheduleVoiceCommand(650, sessionId);
          }
        });
      });
      if (sessionId !== this.voiceSessionId || !this.isVoiceAssistantOpen) {
        await resultListener.remove();
        await stateListener.remove();
        if (this.voiceResultListener === resultListener) this.voiceResultListener = undefined;
        return;
      }
      this.voiceStateListener = stateListener;
      this.isListening = true;
      this.voiceAnswer = 'Listening… say a command.';
      this.voiceResultTimer = window.setTimeout(() => {
        this.ngZone.run(() => {
          if (sessionId !== this.voiceSessionId) return;
          this.voiceResultTimer = undefined;
          if (this.isListening) {
            this.voiceError = true;
            this.voiceAnswer = 'I didn’t hear a command. Close this and tap Ask ClipVault to try again.';
            this.stopVoiceRecognition();
          }
        });
      }, 15000);
      await SpeechRecognition.start({
        language: 'en-IN',
        maxResults: 1,
        partialResults: true,
        popup: false
      });
    } catch (error) {
      if (sessionId !== this.voiceSessionId) return;
      this.isListening = false;
      const message = error instanceof Error ? error.message : 'Unknown voice recognition error.';
      this.voiceError = true;
      this.voiceAnswer = `Voice help could not start: ${message}`;
      await this.removeVoiceListeners();
    }
  }

  private scheduleVoiceCommand(delay: number, sessionId = this.voiceSessionId): void {
    if (!this.isVoiceAssistantOpen || this.voiceCommandHandled || sessionId !== this.voiceSessionId) return;
    if (this.voiceCommandTimer !== undefined) window.clearTimeout(this.voiceCommandTimer);
    this.voiceCommandTimer = window.setTimeout(() => {
      this.ngZone.run(() => {
        this.voiceCommandTimer = undefined;
        if (sessionId !== this.voiceSessionId || !this.isVoiceAssistantOpen || this.voiceCommandHandled) return;
        const transcript = this.voiceQuestion.trim();
        if (!transcript) {
          this.isListening = false;
          this.voiceAnswer = 'I didn’t catch that. Close this and tap Ask ClipVault to try again.';
          void this.removeVoiceListeners();
          return;
        }
        this.voiceCommandHandled = true;
        this.isListening = false;
        if (this.voiceResultTimer !== undefined) {
          window.clearTimeout(this.voiceResultTimer);
          this.voiceResultTimer = undefined;
        }
        this.voiceQuestion = transcript;
        this.voiceError = false;
        this.voiceAnswer = this.answerVoiceQuestion(transcript);
        this.speakVoiceAnswer(this.voiceAnswer);
        this.isVoiceAssistantOpen = false;
        this.voiceSessionId++;
        void this.removeVoiceListeners();
        void SpeechRecognition.stop().catch((error: unknown) => {
          console.error('Could not stop voice recognition after handling a command.', error);
        });
      });
    }, delay);
  }

  private answerVoiceQuestion(question: string): string {
    const text = question.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
    if (!text) return 'I didn’t catch that. Try asking about photos, media, storage, or a section.';

    if (/(quick\s*)?(qr\s*)?scanner|scan\s+(a\s+)?qr|quick\s+scan/.test(text)) {
      this.selectTab('files');
      this.scannerRequest++;
      return 'Opening the QR scanner. Point the camera at a QR code.';
    }

    const wantsSelfie = /(take|capture|click|snap|shoot|make).*(selfie)|^selfie$/.test(text);
    if (wantsSelfie) {
      this.selectTab('files');
      this.selfieRequest++;
      if (/(upload|send)/.test(text) && /(selfie|photo|picture|pic|image)/.test(text)) {
        this.photoUploadAfterCaptureRequest++;
        return 'I’ll capture the selfie, then upload it to your Google Drive.';
      }
      return 'Opening the front camera. I’ll capture the selfie hands-free after a short pause.';
    }

    if (/(upload|choose|pick|browse|select).*(file|document)|file.*(upload|choose|pick)|upload a file/.test(text)) {
      this.selectTab('files');
      this.fileUploadRequest++;
      this.filePickerRequest++;
      return 'Opening the file picker. After you choose a file, I’ll ask Google for Drive permission if needed and upload it to your Drive.';
    }

    const wantsPhotoCapture = /(take|capture|click|snap|shoot).*(photo|picture|pic|image)|\b(photo|picture|pic)\s+(lo|lena|khicho|kheecho)\b/.test(text);
    const wantsPhotoChoice = /(choose|pick|select|browse|gallery).*(photo|picture|pic|image)|\b(photo|picture|pic)\s+(choose|select|pick)\b/.test(text);
    if (wantsPhotoCapture || wantsPhotoChoice || text.includes('photo studio') || text.includes('picture studio') || /^open camera$/.test(text)) {
      this.selectTab('files');
      if (wantsPhotoCapture) {
        this.photoCaptureRequest++;
        if (/(upload|send)/.test(text) && /(photo|picture|pic|image)/.test(text)) {
          this.photoUploadAfterCaptureRequest++;
          return 'I’ll capture the photo, then upload it to your Google Drive.';
        }
        return 'Opening the camera to take a photo. Camera permission may be requested.';
      }
      if (wantsPhotoChoice) {
        this.photoPickerRequest++;
        return 'Opening your photo picker.';
      }
      return 'Opening Photo studio. Say “take a photo” or “choose a photo” to continue.';
    }

    if (/(upload|send)/.test(text) && /(photo|picture|pic|image|selfie)/.test(text)) {
      this.selectTab('files');
      this.photoUploadRequest++;
      return 'Uploading the selected Photo studio image to Google Drive. Google may ask you to approve Drive access.';
    }

    if (/screenshot|screen capture|capture screen/.test(text)) {
      this.selectTab('files');
      if (/(save|download)/.test(text) && /(capture|screenshot|screen)/.test(text)) {
        this.screenCaptureRequest++;
        this.screenshotCaptureAndSaveRequest++;
        return 'Capturing the screen and then opening the save/share action.';
      }
      if (/(save|download)/.test(text)) {
        this.screenshotSaveRequest++;
        return 'Saving the latest screen capture.';
      }
      this.screenCaptureRequest++;
      return 'Capturing the app screen now.';
    }

    if (/refresh.*storage|storage.*refresh|refresh device/.test(text)) {
      this.selectTab('storage');
      this.storageRefreshRequest++;
      return 'Refreshing device storage details.';
    }

    if (/(record|capture|take).*(video)|video.*(record|capture)/.test(text)) {
      this.selectTab('media');
      this.videoRecordRequest++;
      if (/(upload|send)/.test(text)) {
        this.videoUploadAfterPickRequest++;
        return 'Opening the video recorder. I’ll upload the clip to Google Drive after you finish recording.';
      }
      return 'Opening the video recorder. Choose or record the clip, then say “upload video” to send it to Drive.';
    }

    if (/(choose|pick|select|browse).*(video)|video.*(choose|pick)/.test(text)) {
      this.selectTab('media');
      this.videoChooseRequest++;
      if (/(upload|send)/.test(text)) {
        this.videoUploadAfterPickRequest++;
        return 'Opening the video picker. I’ll upload the selected clip to Google Drive.';
      }
      return 'Opening the video picker.';
    }

    if (/(record|make|capture).*(voice|audio)|voice recording/.test(text)) {
      const duration = text.match(/\b(\d{1,3})\s*(seconds?|secs?|minutes?|mins?)\b/);
      const requestedSeconds = duration
        ? Number(duration[1]) * (duration[2].startsWith('min') ? 60 : 1)
        : 30;
      this.selectTab('media');
      this.audioRecordDurationMs = Math.max(3, Math.min(300, requestedSeconds)) * 1000;
      this.audioRecordRequest++;
      if (/(upload|send)/.test(text)) {
        this.audioUploadAfterRecordRequest++;
        return `Recording voice for ${Math.round(this.audioRecordDurationMs / 1000)} seconds, then uploading it to Google Drive.`;
      }
      return `Starting a voice recording. It will stop automatically after ${Math.round(this.audioRecordDurationMs / 1000)} seconds.`;
    }

    if (/(choose|pick|select|browse|add).*(audio|music|track)|audio.*(choose|pick)/.test(text)) {
      this.selectTab('media');
      this.audioChooseRequest++;
      if (/(upload|send)/.test(text)) {
        this.audioUploadAfterPickRequest++;
        return 'Opening the audio picker. I’ll upload the selected track to Google Drive.';
      }
      return 'Opening the audio picker.';
    }

    if (/upload.*(video|audio|voice|track|media)|(?:video|audio|voice|track|media).*upload/.test(text)) {
      this.selectTab('media');
      if (/video/.test(text)) this.videoUploadRequest++;
      else this.audioUploadRequest++;
      return 'Starting the media upload to Google Drive. Google may ask you to approve Drive access.';
    }

    if (/download.*(video|audio|voice|track|media)|(?:video|audio|voice|track|media).*download/.test(text)) {
      this.selectTab('media');
      if (/video/.test(text)) this.videoDownloadRequest++;
      else this.audioDownloadRequest++;
      return 'Starting the media download.';
    }

    if (/(export|download).*(table|applicant|report|csv)|(?:table|applicant|report|csv).*export/.test(text)) {
      this.selectTab('tables');
      this.tableVoiceAction = 'export';
      this.tableVoiceActionRequest++;
      return 'Exporting the applicant table as a CSV file.';
    }

    if (/sort.*(name|applicant)/.test(text)) {
      this.selectTab('tables');
      this.tableVoiceAction = 'sort-name';
      this.tableVoiceActionRequest++;
      return 'Sorting the applicant table by name.';
    }

    if (/sort.*(role|position)/.test(text)) {
      this.selectTab('tables');
      this.tableVoiceAction = 'sort-role';
      this.tableVoiceActionRequest++;
      return 'Sorting the applicant table by position.';
    }

    if (/next page|next applicants/.test(text)) {
      this.selectTab('tables');
      this.tableVoiceAction = 'next-page';
      this.tableVoiceActionRequest++;
      return 'Showing the next table page.';
    }

    if (/previous page|prior page/.test(text)) {
      this.selectTab('tables');
      this.tableVoiceAction = 'previous-page';
      this.tableVoiceActionRequest++;
      return 'Showing the previous table page.';
    }

    if (/sign in.*google|google.*sign in|continue with google/.test(text)) {
      this.selectTab('forms');
      this.googleAuthAction = 'sign-in';
      this.googleAuthActionRequest++;
      return 'Opening Google sign-in. Approve access in the Google dialog if prompted.';
    }

    if (/sign out.*google|google.*sign out/.test(text)) {
      this.selectTab('forms');
      this.googleAuthAction = 'sign-out';
      this.googleAuthActionRequest++;
      return 'Signing out of Google.';
    }

    if (/export.*(report|data|spreadsheet)|download.*(report|spreadsheet)/.test(text)) {
      this.dataExport.downloadSpreadsheet();
      return 'Exporting the ClipVault sample report.';
    }

    if (/stop.*(record|recording)/.test(text)) {
      this.selectTab('media');
      this.audioStopRequest++;
      return 'Stopping the voice recording.';
    }

    const sectionNavigation = /^(open|go to|show|switch to|take me to|navigate to|jump to)\b/.test(text);
    if (sectionNavigation && !/(data|record|search|find|applicant)/.test(text)) {
      const requestedSection = this.sections.find((section) =>
        text.includes(section.id) ||
        text.includes(section.label.toLowerCase()) ||
        text.includes(section.title.toLowerCase()) ||
        (section.id === 'overview' && text.includes('home')) ||
        (section.id === 'media' && ['music', 'video', 'audio'].some((word) => text.includes(word))) ||
        (section.id === 'files' && ['photo', 'capture', 'upload'].some((word) => text.includes(word))) ||
        (section.id === 'charts' && text.includes('chart')) ||
        (section.id === 'tables' && text.includes('table')) ||
        (section.id === 'ads' && text.includes('advertisement')) ||
        (section.id === 'components' && text.includes('component'))
      );
      if (requestedSection) {
        this.selectTab(requestedSection.id);
        return `Opening ${requestedSection.label}.`;
      }
    }

    const applicantQuery = this.extractApplicantQuery(text);
    if (applicantQuery) {
      this.selectTab('tables');
      this.tableSearchTerm = applicantQuery.name;
      this.openTableMatch = applicantQuery.openMatch;
      this.tableSearchRequest++;
      const action = applicantQuery.openMatch ? 'Searching the table and opening the matching record.' : 'Searching the table.';
      return `${action} I’ll look for “${applicantQuery.name}” in the local applicant records.`;
    }

    const isNavigation = /^(open|go to|show|switch to|take me to|navigate to|jump to)\b/.test(text);
    if (isNavigation) {
      const requestedSection = this.sections.find((section) =>
        text.includes(section.id) ||
        text.includes(section.label.toLowerCase()) ||
        text.includes(section.title.toLowerCase()) ||
        (section.id === 'overview' && text.includes('home')) ||
        (section.id === 'media' && ['music', 'video', 'audio'].some((word) => text.includes(word))) ||
        (section.id === 'files' && ['photo', 'capture', 'upload'].some((word) => text.includes(word))) ||
        (section.id === 'charts' && text.includes('chart')) ||
        (section.id === 'tables' && text.includes('table')) ||
        (section.id === 'ads' && text.includes('advertisement')) ||
        (section.id === 'components' && text.includes('component'))
      );
      if (requestedSection) {
        this.selectTab(requestedSection.id);
        return `Opening ${requestedSection.label}.`;
      }
    }

    if (text.includes('what can you do') || text === 'help') {
      return 'I can open app sections and explain how to use ClipVault. Try “open media”, “how do I record voice”, or “how do I upload a photo”.';
    }
    if (text.includes('voice') || text.includes('record audio') || text.includes('record a sound')) {
      this.selectTab('media');
      return 'In Media players, tap Record voice, then Stop recording. You can preview the clip and tap Upload to Drive. Microphone access is requested only when recording starts.';
    }
    if (text.includes('video')) {
      this.selectTab('media');
      return 'In Media players, tap Record to capture a video or Choose a video, then tap Upload to Drive.';
    }
    if (text.includes('photo') || text.includes('picture') || text.includes('image')) {
      this.selectTab('files');
      return 'In Files and capture, take or choose a photo, then tap Upload to Google Drive. The photo uploads only after you tap that button.';
    }
    if (text.includes('where') || text.includes('stored') || (text.includes('drive') && !text.includes('upload'))) {
      return 'Uploaded photos and media go directly to the signed-in user’s Google Drive. ClipVault displays the Drive link; it does not store the media in its database.';
    }
    if (text.includes('storage')) {
      this.selectTab('storage');
      return 'Opening Device storage. This screen shows capacity reported by the device operating system.';
    }

    const matchedSection = this.sections.find((section) =>
      text === section.id || text === section.label.toLowerCase() || text === section.title.toLowerCase()
    );
    if (matchedSection) {
      this.selectTab(matchedSection.id);
      return `Opening ${matchedSection.label}.`;
    }
    return 'I can help with ClipVault sections, photo and media uploads, voice recording, and device storage. Try “open charts” or “how do I upload a video”.';
  }

  private extractApplicantQuery(text: string): { name: string; openMatch: boolean } | null {
    const asksForData = /\b(data|record|details|applicant|table|search|find|look up)\b/.test(text);
    const asksToShow = /\b(show|see|view|dekh|dikha|bata)\b/.test(text);
    if (!asksForData && !asksToShow) return null;

    const stopWords = new Set([
      'add', 'applicant', 'data', 'dekh', 'dekhna', 'details', 'find', 'for', 'hai',
      'ka', 'ke', 'ki', 'look', 'me', 'mujhe', 'naam', 'record', 'search', 'show', 'open',
      'table', 'the', 'up', 'view', 'please', 'ro', 'do', 'in', 'on', 's', 'mein', 'ko', 'walla'
    ]);
    const words = text.split(' ').filter((word) => /^[\p{L}\p{N}'-]+$/u.test(word) && !stopWords.has(word));
    if (words.length === 0 || words.length > 3) return null;
    const name = words.join(' ').replace(/^['-]+|['-]+$/g, '').trim();
    if (!name || name.length < 2) return null;
    return { name, openMatch: asksToShow && /\b(data|record|details)\b/.test(text) };
  }

  private clearPendingActionRequests(): void {
    this.scannerRequest = 0;
    this.photoCaptureRequest = 0;
    this.selfieRequest = 0;
    this.photoPickerRequest = 0;
    this.photoUploadRequest = 0;
    this.photoUploadAfterCaptureRequest = 0;
    this.filePickerRequest = 0;
    this.fileUploadRequest = 0;
    this.screenCaptureRequest = 0;
    this.screenshotSaveRequest = 0;
    this.screenshotCaptureAndSaveRequest = 0;
    this.storageRefreshRequest = 0;
    this.videoRecordRequest = 0;
    this.videoChooseRequest = 0;
    this.videoUploadRequest = 0;
    this.videoDownloadRequest = 0;
    this.videoUploadAfterPickRequest = 0;
    this.audioChooseRequest = 0;
    this.audioRecordRequest = 0;
    this.audioStopRequest = 0;
    this.audioUploadRequest = 0;
    this.audioDownloadRequest = 0;
    this.audioUploadAfterPickRequest = 0;
    this.audioUploadAfterRecordRequest = 0;
    this.audioRecordDurationMs = 60000;
    this.tableSearchTerm = '';
    this.tableSearchRequest = 0;
    this.openTableMatch = false;
    this.tableVoiceAction = '';
    this.tableVoiceActionRequest = 0;
    this.googleAuthAction = '';
    this.googleAuthActionRequest = 0;
  }

  private speakVoiceAnswer(answer: string): void {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(answer);
    utterance.lang = 'en-IN';
    window.speechSynthesis.speak(utterance);
  }

  private stopVoiceRecognition(): void {
    if (typeof window !== 'undefined') {
      if (this.voiceResultTimer !== undefined) window.clearTimeout(this.voiceResultTimer);
      if (this.voiceCommandTimer !== undefined) window.clearTimeout(this.voiceCommandTimer);
    }
    this.voiceResultTimer = undefined;
    this.voiceCommandTimer = undefined;
    this.voiceCommandHandled = true;
    this.isListening = false;
    void this.removeVoiceListeners().finally(() => {
      if (this.isNative) {
        void SpeechRecognition.stop().catch((error: unknown) => {
          console.error('Could not stop voice recognition.', error);
        });
      }
    });
  }

  private async removeVoiceListeners(): Promise<void> {
    const listeners = [this.voiceResultListener, this.voiceStateListener];
    this.voiceResultListener = undefined;
    this.voiceStateListener = undefined;
    for (const listener of listeners) {
      if (listener) {
        await listener.remove().catch((error: unknown) => {
          console.error('Could not remove a voice recognition listener.', error);
        });
      }
    }
  }

  private async registerShortcutListener(): Promise<void> {
    try {
      this.appUrlOpenListener = await App.addListener('appUrlOpen', ({ url }) => {
        this.handleAppUrlOpen(url);
      });
      const launch = await App.getLaunchUrl();
      if (launch?.url) this.handleAppUrlOpen(launch.url);
    } catch (error) {
      console.error('Could not register the QR scanner app shortcut.', error);
    }
  }

  private handleAppUrlOpen(url: string): void {
    let launchUrl: URL;
    try {
      launchUrl = new URL(url);
    } catch {
      return;
    }

    if (launchUrl.protocol !== 'clipvault:') return;
    if (launchUrl.hostname === 'scan') {
      this.selectTab('files');
      this.autoStartQrScanner = true;
      return;
    }
    if (launchUrl.hostname === 'live') {
      const roomId = launchUrl.searchParams.get('room');
      if (!roomId || !/^[A-Za-z0-9_-]{20,64}$/.test(roomId)) return;
      this.liveRoomId = roomId;
      this.selectTab('live');
    }
  }
}
