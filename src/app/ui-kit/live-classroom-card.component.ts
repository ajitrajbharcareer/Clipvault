import { ChangeDetectorRef, Component, ElementRef, Input, NgZone, OnChanges, OnDestroy, SimpleChanges, ViewChild } from '@angular/core';
import { SpeechRecognition } from '@capacitor-community/speech-recognition';
import { Capacitor, type PluginListenerHandle } from '@capacitor/core';
import { Share } from '@capacitor/share';
import { IonIcon } from '@ionic/angular/standalone';
import { LivePeerService, type LivePeerActivity, type LivePeerSession, type LivePeerState } from './live-peer.service';
import { registerUiKitIcons } from './register-ui-kit-icons';

interface BrowserSpeechRecognitionAlternative {
  transcript: string;
}

interface BrowserSpeechRecognitionResult extends ArrayLike<BrowserSpeechRecognitionAlternative> {
  isFinal: boolean;
}

interface BrowserSpeechRecognitionEvent extends Event {
  resultIndex: number;
  results: ArrayLike<BrowserSpeechRecognitionResult>;
}

interface BrowserSpeechRecognition extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: BrowserSpeechRecognitionEvent) => void) | null;
  onerror: ((event: Event) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
}

interface BrowserSpeechRecognitionConstructor {
  new(): BrowserSpeechRecognition;
}

declare global {
  interface Window {
    SpeechRecognition?: BrowserSpeechRecognitionConstructor;
    webkitSpeechRecognition?: BrowserSpeechRecognitionConstructor;
  }
}

type MeetingPanel = 'people' | 'chat' | null;

@Component({
  selector: 'app-live-classroom-card',
  standalone: true,
  imports: [IonIcon],
  template: `
    <article class="meeting-card">
    <div [hidden]="isCallOpen">
      <article class="meeting-lobby">
        <section class="lobby-copy">
          <div class="meeting-eyebrow"><span class="online-dot"></span> PRIVATE PEER-TO-PEER ROOM</div>
          <h2>Make every conversation feel closer.</h2>
          <p>Start a direct video call, invite one person, and keep your camera and microphone in your control.</p>
          <label class="meeting-field">
            <span>Your name</span>
            <input [value]="displayName" (input)="displayName = inputValue($event)" maxlength="32" autocomplete="name" placeholder="How should others see you?">
          </label>
          <label class="meeting-field">
            <span>Invite link or room code <small>(leave blank to host)</small></span>
            <input [value]="roomInput" (input)="roomInput = inputValue($event)" autocomplete="off" placeholder="Paste a ClipVault invite or room code">
          </label>
          <button class="lobby-start-button" type="button" [disabled]="isConnecting" (click)="openCall()">
            <ion-icon name="videocam-outline"></ion-icon>
            {{ isConnecting ? 'Preparing your room…' : roomInput.trim() ? 'Join meeting' : 'Start a meeting' }}
          </button>
          <div class="lobby-assurance"><ion-icon name="shield-checkmark-outline"></ion-icon><span>Direct video · No recording · One guest per room</span></div>
        </section>
        <section class="lobby-art" aria-label="Video meeting preview illustration">
          <div class="art-orbit orbit-one"></div><div class="art-orbit orbit-two"></div>
          <div class="art-video-card art-video-main"><div class="art-person art-person-one"></div><span>Ready when you are</span></div>
          <div class="art-video-card art-video-small"><div class="art-person art-person-two"></div><span>One guest</span></div>
          <div class="art-live-pill"><i></i> DIRECT CONNECTION</div>
          <div class="art-caption">A little more face time.<br><b>A lot less friction.</b></div>
        </section>
      </article>
    </div>
    <div [hidden]="!isCallOpen">
      <article class="meeting-room">
        <header class="meeting-topbar">
          <div class="meeting-brand">
            <span class="meeting-brand-icon"><ion-icon name="videocam-outline"></ion-icon></span>
            <span><b>ClipVault Meet</b><small>Private room · {{ isConnected ? 'Connected' : 'Connecting' }}</small></span>
          </div>
          <div class="meeting-room-meta">
            <span class="room-code-chip">{{ roomName.slice(0, 8) }}</span>
            <span class="meeting-duration">{{ elapsedLabel }}</span>
            <span class="connection-chip" [class.online]="isConnected"><i></i>{{ isConnected ? 'Direct' : 'Waiting' }}</span>
          </div>
          <div class="meeting-header-actions">
            <button type="button" class="meeting-header-button" (click)="shareInvite()" [disabled]="isSharing" aria-label="Share invite">
              <ion-icon name="share-outline"></ion-icon><span>Invite</span>
            </button>
            <button type="button" class="meeting-header-button" [class.selected]="activePanel === 'people'" (click)="togglePanel('people')" aria-label="Show participants">
              <ion-icon name="people-outline"></ion-icon><span>People</span>
            </button>
            <button type="button" class="meeting-header-button" [class.selected]="activePanel === 'chat'" (click)="togglePanel('chat')" aria-label="Open meeting chat">
              <ion-icon name="chatbubble-ellipses-outline"></ion-icon><span>Chat</span>
            </button>
          </div>
        </header>

        <div class="meeting-layout" [class.with-panel]="activePanel !== null">
          <main class="meeting-stage">
            <div class="video-grid" [class.screen-share-grid]="isScreenSharing || isRemoteScreenSharing">
              <div class="video-tile local-tile" [class.screen-content]="isScreenSharing" [class.camera-off]="isCameraOff && !isScreenSharing">
                <video #localVideo autoplay playsinline muted aria-label="Your camera or shared screen"></video>
                @if (isCameraOff && !isScreenSharing) { <div class="camera-off-avatar">{{ initials(displayName) }}</div> }
                @if (isHandRaised) { <span class="raised-hand-indicator">✋ Hand raised</span> }
                <div class="tile-caption"><span class="tile-name">{{ displayName }} <small>(You)</small></span><span class="tile-status"><ion-icon [name]="isMicrophoneMuted ? 'mic-off-outline' : 'mic-outline'"></ion-icon>{{ isMicrophoneMuted ? 'Muted' : '' }}</span></div>
                @if (isScreenSharing) { <span class="screen-share-tag">YOU ARE SHARING</span> }
              </div>
              <div class="video-tile remote-tile" [class.screen-content]="isRemoteScreenSharing" [class.camera-off]="!hasRemoteVideo">
                <video #remoteVideo autoplay playsinline aria-label="Other participant video"></video>
                @if (!hasRemoteVideo) {
                  <div class="waiting-participant"><div class="waiting-avatar">{{ initials(remoteName) }}</div><b>{{ remoteName }}</b><small>{{ isConnected ? 'Camera is off' : 'Waiting for them to join…' }}</small></div>
                }
                @if (isRemoteHandRaised) { <span class="raised-hand-indicator remote-hand">✋ Hand raised</span> }
                <div class="tile-caption"><span class="tile-name">{{ remoteName }}</span><span class="tile-status"><ion-icon name="mic-outline"></ion-icon></span></div>
                @if (isRemoteScreenSharing) { <span class="screen-share-tag">SHARING SCREEN</span> }
              </div>
            </div>
            @if (captionText) {
              <div class="live-caption" role="status"><small>{{ captionSpeaker }}</small><span>{{ captionText }}</span></div>
            }
            @if (reactionToast) { <div class="reaction-toast" role="status">{{ reactionToast }}</div> }
            @if (!screenShareAvailable) { <div class="platform-hint">Screen sharing isn’t supported by this browser/WebView.</div> }
          </main>

          @if (activePanel) {
            <aside class="meeting-side-panel">
              <header class="side-panel-header">
                <span><b>{{ activePanel === 'people' ? 'People' : 'In-call messages' }}</b><small>{{ activePanel === 'people' ? '2-person room' : 'Only people in this room can see chat' }}</small></span>
                <button type="button" class="panel-close" (click)="activePanel = null" aria-label="Close panel"><ion-icon name="close-outline"></ion-icon></button>
              </header>

              @if (activePanel === 'people') {
                <div class="participants-list">
                  <div class="participant-row">
                    <span class="participant-avatar">{{ initials(displayName) }}</span>
                    <span class="participant-details"><b>{{ displayName }} <small>(You)</small></b><small>{{ isScreenSharing ? 'Sharing screen' : 'Meeting host/guest' }}</small></span>
                    <ion-icon [name]="isMicrophoneMuted ? 'mic-off-outline' : 'mic-outline'" [class.muted]="isMicrophoneMuted"></ion-icon>
                  </div>
                  <div class="participant-row">
                    <span class="participant-avatar other-avatar">{{ initials(remoteName) }}</span>
                    <span class="participant-details"><b>{{ remoteName }}</b><small>{{ isRemoteScreenSharing ? 'Sharing screen' : isConnected ? 'In the meeting' : 'Waiting to join' }}</small></span>
                    <ion-icon name="mic-outline"></ion-icon>
                  </div>
                </div>
                <div class="panel-privacy"><ion-icon name="shield-checkmark-outline"></ion-icon><span>Audio/video is peer-to-peer. This room supports one guest.</span></div>
              } @else {
                <div class="chat-message-list" #chatLog aria-live="polite">
                  @if (!messages.length) { <div class="chat-empty"><span>💬</span><b>Say hello</b><small>Messages are visible only during this room.</small></div> }
                  @for (message of messages; track message.id) {
                    <div class="chat-message" [class.own-message]="message.senderUid === localUid">
                      <small>{{ message.senderUid === localUid ? 'You' : remoteName }} · {{ messageTime(message.createdAt) }}</small>
                      <p>{{ message.value }}</p>
                    </div>
                  }
                </div>
                <form class="chat-composer" (submit)="sendChat($event)">
                  <input [value]="chatDraft" (input)="chatDraft = inputValue($event)" maxlength="1000" placeholder="Write a message…" aria-label="Write a chat message">
                  <button type="submit" [disabled]="!chatDraft.trim() || isSendingChat" aria-label="Send message"><ion-icon name="send-outline"></ion-icon></button>
                </form>
              }
            </aside>
          }
        </div>

        @if (isReactionMenuOpen) {
          <div class="reaction-picker" aria-label="Quick reactions">
            @for (emoji of reactions; track emoji) {
              <button type="button" (click)="sendReaction(emoji)" [attr.aria-label]="'Send reaction ' + emoji">{{ emoji }}</button>
            }
          </div>
        }

        <footer class="meeting-controls">
          <div class="controls-leading"><span class="secure-mark"><ion-icon name="shield-checkmark-outline"></ion-icon> Private call</span><span class="controls-time">{{ elapsedLabel }}</span></div>
          <div class="controls-center">
            <button type="button" class="control-button" [class.control-off]="isMicrophoneMuted" (click)="toggleMicrophone()" [attr.aria-label]="isMicrophoneMuted ? 'Unmute microphone' : 'Mute microphone'">
              <ion-icon [name]="isMicrophoneMuted ? 'mic-off-outline' : 'mic-outline'"></ion-icon><small>{{ isMicrophoneMuted ? 'Unmute' : 'Mute' }}</small>
            </button>
            <button type="button" class="control-button" [class.control-off]="isCameraOff" (click)="toggleCamera()" [attr.aria-label]="isCameraOff ? 'Turn camera on' : 'Turn camera off'">
              <ion-icon [name]="isCameraOff ? 'videocam-off-outline' : 'camera-outline'"></ion-icon><small>{{ isCameraOff ? 'Camera on' : 'Camera' }}</small>
            </button>
            <button type="button" class="control-button" [class.control-active]="isScreenSharing" [disabled]="!screenShareAvailable" (click)="toggleScreenShare()" [attr.aria-label]="isScreenSharing ? 'Stop sharing screen' : 'Share screen'">
              <ion-icon name="share-outline"></ion-icon><small>{{ isScreenSharing ? 'Stop share' : 'Share screen' }}</small>
            </button>
            <button type="button" class="control-button" [class.control-active]="isCaptionsOn" (click)="toggleCaptions()" [attr.aria-label]="isCaptionsOn ? 'Turn captions off' : 'Turn captions on'">
              <span class="cc-icon">CC</span><small>{{ isCaptionsOn ? 'Captions on' : 'Captions' }}</small>
            </button>
            <button type="button" class="control-button" [class.control-active]="isHandRaised" (click)="toggleRaiseHand()" [attr.aria-label]="isHandRaised ? 'Lower hand' : 'Raise hand'">
              <ion-icon name="hand-left-outline"></ion-icon><small>{{ isHandRaised ? 'Lower hand' : 'Raise hand' }}</small>
            </button>
            <button type="button" class="control-button" [class.control-active]="isReactionMenuOpen" (click)="isReactionMenuOpen = !isReactionMenuOpen" aria-label="Choose a reaction">
              <ion-icon name="happy-outline"></ion-icon><small>React</small>
            </button>
          </div>
          <button type="button" class="leave-meeting-button" (click)="leaveClass()"><ion-icon name="call-outline"></ion-icon><span>Leave</span></button>
        </footer>
        <p class="meeting-disclaimer">No recording. Screen share is available only on supported platforms. Captions use your device/browser speech service and share text—not audio—over Firebase.</p>
      </article>
    </div>

      @if (status) { <p class="meeting-status" [class.error]="hasError" role="status">{{ status }}</p> }
    </article>
  `,
  styles: [`
    :host { display: block; min-width: 0; }
    .meeting-lobby { display: grid; grid-template-columns: minmax(0, .95fr) minmax(320px, 1.05fr); min-height: 430px; overflow: hidden; border: 1px solid #e8ebf3; border-radius: 20px; background: #fff; box-shadow: 0 16px 42px #1c27400d; }
    .lobby-copy { display: flex; flex-direction: column; align-items: flex-start; justify-content: center; padding: clamp(24px, 4vw, 46px); }
    .meeting-eyebrow { display: flex; align-items: center; gap: 8px; color: #64708a; font-size: 9px; font-weight: 850; letter-spacing: 1.1px; }
    .online-dot { width: 7px; height: 7px; border-radius: 50%; background: #23ae82; box-shadow: 0 0 0 4px #23ae8218; }
    .lobby-copy h2 { max-width: 430px; margin: 18px 0 10px; color: #202a42; font-size: clamp(25px, 3.2vw, 38px); line-height: 1.12; letter-spacing: -1.3px; }
    .lobby-copy > p { max-width: 410px; margin: 0 0 23px; color: #79839a; font-size: 12px; line-height: 1.7; }
    .meeting-field { width: 100%; max-width: 430px; margin-bottom: 12px; }
    .meeting-field > span { display: block; margin: 0 0 6px 2px; color: #536079; font-size: 10px; font-weight: 750; }
    .meeting-field small { color: #8d96a8; font-size: 9px; font-weight: 450; }
    .meeting-field input { width: 100%; height: 43px; padding: 0 12px; border: 1px solid #e2e6ef; border-radius: 9px; outline: none; color: #303b54; background: #fff; font-size: 11px; }
    .meeting-field input:focus { border-color: #6875e9; box-shadow: 0 0 0 3px #6875e91a; }
    .lobby-start-button { display: flex; align-items: center; justify-content: center; gap: 8px; width: 100%; max-width: 430px; min-height: 46px; margin-top: 4px; border: 0; border-radius: 10px; color: #fff; background: linear-gradient(110deg,#5968df,#7459d8); box-shadow: 0 8px 18px #665ddd38; font-size: 11px; font-weight: 800; cursor: pointer; }
    .lobby-start-button:disabled { opacity: .6; cursor: wait; }
    .lobby-start-button ion-icon { font-size: 17px; }
    .lobby-assurance { display: flex; align-items: center; gap: 7px; margin-top: 15px; color: #7e899e; font-size: 9px; }
    .lobby-assurance ion-icon { color: #28a982; font-size: 15px; }
    .lobby-art { position: relative; display: grid; min-height: 360px; overflow: hidden; place-items: center; background: radial-gradient(ellipse at 68% 32%,#5969de 0,#343d91 30%,#20274c 68%,#1a2038 100%); }
    .lobby-art::before { position: absolute; inset: 0; background: linear-gradient(145deg,#fff0 35%,#11193657); content: ''; }
    .art-orbit { position: absolute; width: 330px; height: 330px; border: 1px solid #ffffff20; border-radius: 50%; }
    .orbit-one { transform: scale(1.35); }
    .orbit-two { transform: scale(1.8); opacity: .55; }
    .art-video-card { position: absolute; z-index: 1; display: flex; align-items: flex-end; overflow: hidden; border: 1px solid #ffffff5c; border-radius: 14px; background: linear-gradient(150deg,#f2c6a9,#866d9b 50%,#384d70); box-shadow: 0 20px 50px #090e294d; }
    .art-video-main { width: 56%; height: 57%; left: 18%; top: 17%; transform: rotate(-4deg); }
    .art-video-small { width: 31%; height: 35%; right: 12%; bottom: 17%; transform: rotate(5deg); background: linear-gradient(145deg,#f1d8a6,#a76a73 52%,#38476d); }
    .art-video-card > span { width: 100%; padding: 8px 10px; color: #fff; background: #11182a9c; font-size: 9px; font-weight: 700; }
    .art-person { position: absolute; top: 14%; left: 25%; width: 48%; height: 72%; border-radius: 45% 45% 20% 20%; background: linear-gradient(180deg,#efc8ad 0 30%,#293755 31%); box-shadow: inset 12px 0 22px #ffffff36; }
    .art-person::before { position: absolute; top: -4%; left: 14%; width: 72%; height: 42%; border-radius: 48% 48% 45% 45%; background: #55414a; content: ''; }
    .art-person-two { background: linear-gradient(180deg,#eac09e 0 30%,#76609b 31%); }
    .art-live-pill { position: absolute; z-index: 2; top: 8%; right: 8%; display: flex; align-items: center; gap: 6px; padding: 7px 10px; border: 1px solid #ffffff2a; border-radius: 20px; color: #fff; background: #ffffff19; font-size: 8px; font-weight: 850; letter-spacing: .5px; backdrop-filter: blur(8px); }
    .art-live-pill i { width: 6px; height: 6px; border-radius: 50%; background: #53e2b1; }
    .art-caption { position: absolute; z-index: 2; bottom: 7%; left: 8%; color: #ffffffad; font-size: 11px; line-height: 1.6; }
    .art-caption b { color: #fff; font-size: 14px; }
    .meeting-room { overflow: hidden; border: 1px solid #252b3a; border-radius: 18px; color: #f5f6fb; background: #111521; box-shadow: 0 16px 42px #0e132214; }
    .meeting-topbar { display: flex; align-items: center; justify-content: space-between; gap: 14px; min-height: 67px; padding: 0 18px; border-bottom: 1px solid #ffffff12; background: #171c2a; }
    .meeting-brand,.meeting-room-meta,.meeting-header-actions { display: flex; align-items: center; }
    .meeting-brand { gap: 10px; min-width: 150px; }
    .meeting-brand-icon { display: grid; width: 34px; height: 34px; place-items: center; border-radius: 10px; color: #fff; background: linear-gradient(140deg,#6576ee,#8a5ee3); }
    .meeting-brand-icon ion-icon { font-size: 18px; }
    .meeting-brand > span:last-child { display: grid; gap: 3px; }
    .meeting-brand b { color: #f6f7fc; font-size: 11px; }
    .meeting-brand small { color: #a0a8bb; font-size: 8px; }
    .meeting-room-meta { gap: 11px; color: #9da6ba; font-size: 9px; }
    .room-code-chip { padding: 6px 8px; border: 1px solid #ffffff1a; border-radius: 6px; color: #d7dbea; background: #ffffff08; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; letter-spacing: .5px; }
    .connection-chip { display: flex; align-items: center; gap: 5px; }
    .connection-chip i { width: 6px; height: 6px; border-radius: 50%; background: #f0ad55; }
    .connection-chip.online i { background: #35d7a2; box-shadow: 0 0 8px #35d7a2; }
    .meeting-header-actions { gap: 6px; }
    .meeting-header-button { display: flex; align-items: center; gap: 6px; min-height: 34px; padding: 0 10px; border: 1px solid transparent; border-radius: 8px; color: #c4cada; background: transparent; font-size: 9px; cursor: pointer; }
    .meeting-header-button ion-icon { font-size: 15px; }
    .meeting-header-button:hover,.meeting-header-button.selected { border-color: #ffffff1a; color: #fff; background: #ffffff12; }
    .meeting-layout { display: grid; grid-template-columns: minmax(0,1fr); min-height: 515px; }
    .meeting-layout.with-panel { grid-template-columns: minmax(0,1fr) 300px; }
    .meeting-stage { position: relative; display: flex; min-width: 0; min-height: 515px; align-items: center; justify-content: center; padding: 18px; background: radial-gradient(ellipse at 50% 42%,#1b2233,#111521 72%); }
    .video-grid { display: grid; width: 100%; height: 100%; grid-template-columns: repeat(2,minmax(0,1fr)); gap: 12px; }
    .video-grid.screen-share-grid { grid-template-columns: minmax(0,1fr) minmax(220px,.55fr); }
    .video-tile { position: relative; display: grid; min-width: 0; min-height: 350px; overflow: hidden; place-items: center; border: 1px solid #ffffff19; border-radius: 14px; background: #222939; box-shadow: 0 9px 26px #05081150; }
    .video-tile video { width: 100%; height: 100%; min-height: 350px; object-fit: cover; background: #171c29; }
    .video-tile.screen-content video { object-fit: contain; background: #080b12; }
    .tile-caption { position: absolute; right: 0; bottom: 0; left: 0; display: flex; align-items: center; justify-content: space-between; gap: 8px; min-height: 40px; padding: 7px 10px; color: #fff; background: linear-gradient(transparent,#080b12c9); }
    .tile-name { overflow: hidden; font-size: 10px; font-weight: 750; text-overflow: ellipsis; white-space: nowrap; }
    .tile-name small { color: #c3cada; font-weight: 450; }
    .tile-status { display: flex; align-items: center; gap: 4px; min-width: 17px; color: #ffc0c1; font-size: 8px; }
    .tile-status ion-icon { font-size: 14px; }
    .camera-off-avatar,.waiting-participant { display: flex; position: absolute; inset: 0; align-items: center; justify-content: center; flex-direction: column; gap: 8px; color: #fff; background: radial-gradient(circle at 50% 34%,#38415a,#1b2030 62%); }
    .camera-off-avatar { font-size: 39px; font-weight: 700; }
    .waiting-participant b { font-size: 13px; }
    .waiting-participant small { color: #aab3c6; font-size: 9px; }
    .waiting-avatar,.participant-avatar { display: grid; width: 62px; height: 62px; flex: 0 0 auto; place-items: center; border-radius: 50%; color: #fff; background: linear-gradient(145deg,#6674e4,#9a67d9); font-size: 21px; font-weight: 750; }
    .participant-avatar { width: 36px; height: 36px; font-size: 12px; }
    .participant-avatar.other-avatar { background: linear-gradient(145deg,#2fae91,#587dd9); }
    .raised-hand-indicator { position: absolute; z-index: 2; top: 12px; right: 12px; padding: 7px 9px; border-radius: 7px; color: #221e16; background: #ffd166; font-size: 9px; font-weight: 800; }
    .remote-hand { right: auto; left: 12px; }
    .screen-share-tag { position: absolute; z-index: 2; top: 12px; left: 12px; padding: 6px 8px; border-radius: 6px; color: #fff; background: #5869db; font-size: 8px; font-weight: 850; letter-spacing: .4px; }
    .live-caption { position: absolute; right: 9%; bottom: 28px; left: 9%; z-index: 3; display: grid; gap: 4px; padding: 11px 15px; border: 1px solid #ffffff1a; border-radius: 10px; color: #fff; background: #0a0d16d9; text-align: center; backdrop-filter: blur(8px); }
    .live-caption small { color: #aab6ff; font-size: 8px; font-weight: 800; }
    .live-caption span { font-size: 13px; line-height: 1.45; }
    .reaction-toast { position: absolute; top: 24px; left: 50%; z-index: 4; padding: 9px 14px; border: 1px solid #ffffff25; border-radius: 20px; color: #fff; background: #272d40e8; font-size: 13px; box-shadow: 0 8px 22px #0005; transform: translateX(-50%); }
    .platform-hint { position: absolute; right: 18px; bottom: 8px; color: #8590a7; font-size: 8px; }
    .meeting-side-panel { display: flex; min-width: 0; flex-direction: column; border-left: 1px solid #e7eaf1; color: #293149; background: #fff; }
    .side-panel-header { display: flex; align-items: center; justify-content: space-between; gap: 10px; min-height: 67px; padding: 0 14px; border-bottom: 1px solid #edf0f5; }
    .side-panel-header > span { display: grid; gap: 4px; }
    .side-panel-header b { font-size: 12px; }
    .side-panel-header small { color: #8a93a5; font-size: 8px; }
    .panel-close { display: grid; width: 30px; height: 30px; place-items: center; border: 0; border-radius: 7px; color: #69748c; background: #f3f5f9; cursor: pointer; }
    .panel-close ion-icon { font-size: 16px; }
    .participants-list { display: grid; align-content: start; gap: 4px; padding: 12px; }
    .participant-row { display: flex; align-items: center; gap: 9px; min-height: 56px; padding: 7px 5px; }
    .participant-details { display: grid; flex: 1; gap: 4px; min-width: 0; }
    .participant-details b { overflow: hidden; color: #333d55; font-size: 9px; text-overflow: ellipsis; white-space: nowrap; }
    .participant-details b small { color: #8b95a8; font-size: 8px; font-weight: 450; }
    .participant-details > small { color: #8b95a8; font-size: 8px; }
    .participant-row > ion-icon { color: #6f7c96; font-size: 16px; }
    .participant-row > ion-icon.muted { color: #d25c61; }
    .panel-privacy { display: flex; gap: 7px; margin: auto 12px 12px; padding: 10px; border-radius: 8px; color: #69758b; background: #f4f6fb; font-size: 8px; line-height: 1.45; }
    .panel-privacy ion-icon { flex: 0 0 auto; color: #30a87f; font-size: 14px; }
    .chat-message-list { display: flex; flex: 1; min-height: 330px; max-height: 420px; flex-direction: column; gap: 11px; overflow-y: auto; padding: 14px 12px; }
    .chat-empty { display: grid; flex: 1; align-content: center; justify-items: center; gap: 7px; color: #59647a; text-align: center; }
    .chat-empty > span { font-size: 23px; }
    .chat-empty b { font-size: 11px; }
    .chat-empty small { max-width: 170px; color: #929aab; font-size: 8px; line-height: 1.5; }
    .chat-message { align-self: flex-start; max-width: 90%; }
    .chat-message.own-message { align-self: flex-end; }
    .chat-message > small { display: block; margin: 0 3px 4px; color: #929bad; font-size: 8px; }
    .chat-message p { margin: 0; padding: 8px 10px; border-radius: 4px 11px 11px; color: #38435d; background: #f0f2f8; font-size: 10px; line-height: 1.5; overflow-wrap: anywhere; }
    .chat-message.own-message p { border-radius: 11px 4px 11px 11px; color: #fff; background: #626ed6; }
    .chat-composer { display: flex; gap: 7px; margin: auto 11px 12px; padding: 6px; border: 1px solid #e4e8f0; border-radius: 10px; background: #fff; }
    .chat-composer input { flex: 1; min-width: 0; border: 0; outline: 0; color: #34405a; font-size: 9px; }
    .chat-composer button { display: grid; width: 31px; height: 31px; place-items: center; border: 0; border-radius: 7px; color: #fff; background: #6370da; cursor: pointer; }
    .chat-composer button:disabled { opacity: .45; cursor: default; }
    .chat-composer ion-icon { font-size: 15px; }
    .meeting-controls { position: relative; display: flex; align-items: center; justify-content: space-between; gap: 10px; min-height: 82px; padding: 10px 17px; border-top: 1px solid #ffffff12; background: #171c2a; }
    .controls-leading { display: flex; align-items: center; gap: 11px; min-width: 145px; }
    .secure-mark { display: flex; align-items: center; gap: 5px; color: #aeb8ca; font-size: 8px; }
    .secure-mark ion-icon { color: #55c99e; font-size: 13px; }
    .controls-time { color: #d0d5e0; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 9px; }
    .controls-center { display: flex; align-items: center; justify-content: center; gap: 7px; }
    .control-button { display: flex; min-width: 56px; align-items: center; justify-content: center; flex-direction: column; gap: 5px; padding: 7px 8px; border: 1px solid transparent; border-radius: 9px; color: #c9cfde; background: transparent; cursor: pointer; }
    .control-button ion-icon,.cc-icon { font-size: 18px; }
    .cc-icon { display: grid; width: 20px; height: 18px; place-items: center; border: 1.5px solid currentColor; border-radius: 4px; font-size: 8px; font-weight: 900; }
    .control-button small { font-size: 8px; white-space: nowrap; }
    .control-button:hover,.control-button.control-active { color: #fff; background: #ffffff18; }
    .control-button.control-off { color: #ffb4b8; background: #c74d5c30; }
    .control-button:disabled { opacity: .4; cursor: not-allowed; }
    .leave-meeting-button { display: flex; min-width: 70px; min-height: 39px; align-items: center; justify-content: center; gap: 6px; border: 0; border-radius: 10px; color: #fff; background: #d44c5a; font-size: 9px; font-weight: 800; cursor: pointer; }
    .leave-meeting-button ion-icon { font-size: 15px; transform: rotate(135deg); }
    .reaction-picker { position: absolute; right: 20%; bottom: 83px; z-index: 5; display: flex; gap: 6px; padding: 8px; border: 1px solid #ffffff20; border-radius: 22px; background: #252b3beb; box-shadow: 0 9px 25px #0006; }
    .reaction-picker button { display: grid; width: 34px; height: 34px; place-items: center; border: 0; border-radius: 50%; background: transparent; font-size: 19px; cursor: pointer; }
    .reaction-picker button:hover { background: #ffffff19; transform: scale(1.12); }
    .meeting-disclaimer { margin: 0; padding: 8px 14px; color: #929bb0; background: #141927; font-size: 8px; line-height: 1.45; text-align: center; }
    .meeting-status { margin: 0; padding: 10px 14px; color: #187b5e; background: #eef9f4; font-size: 10px; line-height: 1.5; }
    .meeting-status.error { color: #ad4b4e; background: #fff1f0; }
    @media (max-width: 840px) {
      .meeting-layout.with-panel { grid-template-columns: minmax(0,1fr) 270px; }
      .meeting-topbar { flex-wrap: wrap; padding: 10px 12px; }
      .meeting-brand { min-width: 120px; }
      .meeting-room-meta { margin-left: auto; }
      .meeting-header-actions { width: 100%; justify-content: flex-end; }
      .meeting-stage { min-height: 430px; padding: 10px; }
      .video-tile,.video-tile video { min-height: 290px; }
      .controls-leading { min-width: auto; }
      .secure-mark { display: none; }
      .control-button { min-width: 48px; padding: 6px 4px; }
      .controls-center { gap: 2px; }
    }
    @media (max-width: 640px) {
      .meeting-lobby { grid-template-columns: 1fr; }
      .lobby-copy { padding: 25px 20px; }
      .lobby-art { min-height: 255px; }
      .meeting-layout,.meeting-layout.with-panel { grid-template-columns: minmax(0,1fr); }
      .meeting-stage { min-height: 390px; padding: 9px; }
      .video-grid,.video-grid.screen-share-grid { grid-template-columns: 1fr; gap: 8px; }
      .video-tile,.video-tile video { min-height: 225px; }
      .video-tile:not(.screen-content) { max-height: 270px; }
      .meeting-side-panel { min-height: 340px; border-top: 1px solid #e7eaf1; border-left: 0; }
      .chat-message-list { min-height: 230px; }
      .meeting-controls { align-items: center; flex-wrap: wrap; justify-content: center; gap: 6px; padding: 9px 8px; }
      .controls-leading { display: none; }
      .controls-center { flex: 1 1 100%; justify-content: space-around; gap: 0; }
      .control-button { min-width: 45px; padding: 6px 2px; }
      .control-button ion-icon { font-size: 17px; }
      .control-button small { font-size: 7px; }
      .leave-meeting-button { min-width: 88px; min-height: 36px; }
      .reaction-picker { right: 10px; bottom: 120px; }
      .live-caption { right: 5%; left: 5%; bottom: 12px; }
      .meeting-disclaimer { font-size: 7px; }
    }
  `]
})
export class LiveClassroomCardComponent implements OnChanges, OnDestroy {
  @Input() initialRoomId = '';
  @ViewChild('localVideo') private localVideo?: ElementRef<HTMLVideoElement>;
  @ViewChild('remoteVideo') private remoteVideo?: ElementRef<HTMLVideoElement>;
  @ViewChild('chatLog') private chatLog?: ElementRef<HTMLDivElement>;

  readonly reactions = ['👍', '👏', '❤️', '🎉', '😂'];
  roomInput = '';
  displayName = 'Guest';
  roomName = '';
  inviteUrl = '';
  remoteName = 'Participant';
  status = '';
  chatDraft = '';
  messages: LivePeerActivity[] = [];
  captionSpeaker = '';
  captionText = '';
  reactionToast = '';
  elapsedSeconds = 0;
  isConnecting = false;
  isCallOpen = false;
  isConnected = false;
  isHost = false;
  isSharing = false;
  isSendingChat = false;
  isMicrophoneMuted = false;
  isCameraOff = false;
  isScreenSharing = false;
  isRemoteScreenSharing = false;
  isCaptionsOn = false;
  isHandRaised = false;
  isRemoteHandRaised = false;
  isReactionMenuOpen = false;
  hasRemoteVideo = false;
  hasError = false;
  activePanel: MeetingPanel = 'people';
  private session?: LivePeerSession;
  private destroyed = false;
  private meetingTimer?: number;
  private captionTimer?: number;
  private captionPublishTimer?: number;
  private reactionTimer?: number;
  private nativeCaptionListener?: PluginListenerHandle;
  private browserCaptionRecognizer?: BrowserSpeechRecognition;
  private captionDraft = '';
  private lastSentCaption = '';

  constructor(
    private readonly livePeer: LivePeerService,
    private readonly ngZone: NgZone,
    private readonly changeDetector: ChangeDetectorRef
  ) {
    registerUiKitIcons();
  }

  get elapsedLabel(): string {
    const minutes = Math.floor(this.elapsedSeconds / 60).toString().padStart(2, '0');
    const seconds = (this.elapsedSeconds % 60).toString().padStart(2, '0');
    return `${minutes}:${seconds}`;
  }

  get screenShareAvailable(): boolean {
    return this.session?.canShareScreen ?? false;
  }

  get localUid(): string | undefined {
    return this.session?.localUid;
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['initialRoomId'] && this.initialRoomId) this.roomInput = this.initialRoomId;
  }

  inputValue(event: Event): string {
    return (event.currentTarget as HTMLInputElement).value;
  }

  initials(name: string): string {
    return name.trim().split(/\s+/).slice(0, 2).map(part => part[0]?.toUpperCase() ?? '').join('') || 'P';
  }

  messageTime(timestamp: number): string {
    return new Date(timestamp).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  }

  async openCall(): Promise<void> {
    if (this.isConnecting || this.isCallOpen) return;
    let targetRoom: string | undefined;
    try {
      targetRoom = this.roomInput.trim() ? this.parseRoomId(this.roomInput.trim()) : undefined;
    } catch (error) {
      this.setStatus(error instanceof Error ? error.message : 'Enter a valid ClipVault invite link or room code.', true);
      return;
    }
    if (targetRoom && !/^[A-Za-z0-9_-]{20,64}$/.test(targetRoom)) {
      this.setStatus('That room code is invalid. Ask the host for a new invite link.', true);
      return;
    }
    const name = this.displayName.trim();
    if (!name || name.length > 32) {
      this.setStatus('Enter a display name between 1 and 32 characters.', true);
      return;
    }

    this.isConnecting = true;
    this.isCallOpen = true;
    this.isHost = !targetRoom;
    this.activePanel = 'people';
    this.messages = [];
    this.hasError = false;
    this.status = 'Preparing your private meeting…';
    this.roomName = targetRoom ?? crypto.randomUUID().replace(/-/g, '');
    this.inviteUrl = `clipvault://live?room=${encodeURIComponent(this.roomName)}`;
    this.changeDetector.detectChanges();

    try {
      const session = targetRoom
        ? await this.livePeer.joinRoom(targetRoom, name)
        : await this.livePeer.startHost(this.roomName, name);
      if (this.destroyed || !this.isCallOpen) {
        await session.close();
        return;
      }
      this.session = session;
      this.remoteName = session.remoteName;
      session.onStateChange = state => this.ngZone.run(() => this.updateConnectionState(session, state));
      session.onRemoteTrack = () => this.ngZone.run(() => this.hasRemoteVideo = session.remoteStream.getVideoTracks().length > 0);
      session.onRemoteNameChange = remoteName => this.ngZone.run(() => this.remoteName = remoteName);
      session.onActivity = activity => this.ngZone.run(() => this.handleActivity(session, activity));
      session.onError = message => this.ngZone.run(() => this.setStatus(message, true));
      this.localVideo?.nativeElement && (this.localVideo.nativeElement.srcObject = session.localStream);
      this.remoteVideo?.nativeElement && (this.remoteVideo.nativeElement.srcObject = session.remoteStream);
      this.hasRemoteVideo = session.remoteStream.getVideoTracks().length > 0;
      this.status = this.isHost ? 'Room created. Share the invite with one person.' : 'Joining the host directly…';
      this.hasError = false;
      this.updateConnectionState(session, session.state);
      this.meetingTimer = window.setInterval(() => this.elapsedSeconds++, 1000);
      void this.playVideo(this.localVideo?.nativeElement, true);
      void this.playVideo(this.remoteVideo?.nativeElement, false);
    } catch (error) {
      this.isCallOpen = false;
      this.setStatus(this.getErrorMessage(error), true);
    } finally {
      this.isConnecting = false;
    }
  }

  private parseRoomId(value: string): string {
    if (!/^clipvault:/i.test(value)) return value;
    let invite: URL;
    try {
      invite = new URL(value);
    } catch {
      throw new Error('That invite link is not valid.');
    }
    if (invite.protocol !== 'clipvault:' || invite.hostname !== 'live') {
      throw new Error('Paste a ClipVault live-class invite link or enter its room code.');
    }
    const roomId = invite.searchParams.get('room');
    if (!roomId) throw new Error('That invite link does not contain a room code.');
    return roomId;
  }

  private updateConnectionState(session: LivePeerSession, state: LivePeerState): void {
    if (this.session !== session) return;
    this.isConnected = state === 'connected';
    if (state === 'connected') {
      this.status = 'Direct video connection established.';
      this.hasError = false;
    } else if (state === 'disconnected') {
      this.status = 'Network interrupted. WebRTC is trying to reconnect.';
      this.hasError = false;
    } else if (state === 'failed') {
      this.setStatus('Could not establish a direct connection. This network may require a TURN relay, which this no-relay setup does not use.', true);
    } else if (state === 'closed') {
      this.session = undefined;
      void this.stopCaptions();
      this.finishCall('The other participant left the meeting.');
    }
  }

  private handleActivity(session: LivePeerSession, activity: LivePeerActivity): void {
    if (this.session !== session) return;
    if (activity.kind === 'chat') {
      this.messages = [...this.messages, activity].slice(-100);
      window.setTimeout(() => {
        const element = this.chatLog?.nativeElement;
        if (element) element.scrollTop = element.scrollHeight;
      });
    } else if (activity.kind === 'reaction' && activity.senderUid !== session.localUid) {
      this.showReaction(`${session.remoteName} ${activity.value}`);
    } else if (activity.kind === 'raiseHand' && activity.senderUid !== session.localUid) {
      this.isRemoteHandRaised = activity.value === 'up';
    } else if (activity.kind === 'screenShare' && activity.senderUid !== session.localUid) {
      this.isRemoteScreenSharing = activity.value === 'on';
    } else if (activity.kind === 'caption' && activity.senderUid !== session.localUid) {
      this.captionSpeaker = session.remoteName;
      this.captionText = activity.value;
      if (this.captionTimer !== undefined) window.clearTimeout(this.captionTimer);
      this.captionTimer = window.setTimeout(() => {
        this.captionText = '';
        this.captionTimer = undefined;
      }, 5500);
    }
  }

  private async playVideo(video: HTMLVideoElement | undefined, muted: boolean): Promise<void> {
    if (!video) return;
    video.muted = muted;
    try {
      await video.play();
    } catch {
      if (!muted) this.setStatus('Tap the participant video to enable audio playback.');
    }
  }

  togglePanel(panel: Exclude<MeetingPanel, null>): void {
    this.activePanel = this.activePanel === panel ? null : panel;
    if (panel === 'chat' && this.activePanel === 'chat') {
      window.setTimeout(() => {
        const element = this.chatLog?.nativeElement;
        if (element) element.scrollTop = element.scrollHeight;
      });
    }
  }

  toggleMicrophone(): void {
    const tracks = this.session?.localStream.getAudioTracks() ?? [];
    if (!tracks.length) return;
    this.isMicrophoneMuted = !this.isMicrophoneMuted;
    tracks.forEach(track => track.enabled = !this.isMicrophoneMuted);
  }

  toggleCamera(): void {
    const tracks = this.session?.localStream.getVideoTracks() ?? [];
    if (!tracks.length) return;
    this.isCameraOff = !this.isCameraOff;
    tracks.forEach(track => track.enabled = !this.isCameraOff);
  }

  async toggleScreenShare(): Promise<void> {
    const session = this.session;
    if (!session) return;
    if (this.isScreenSharing) {
      try {
        this.isScreenSharing = false;
        const cameraStream = await session.stopScreenShare();
        if (this.localVideo?.nativeElement) this.localVideo.nativeElement.srcObject = cameraStream;
        await session.sendActivity('screenShare', 'off');
      } catch (error) {
        this.isScreenSharing = true;
        this.setStatus(this.getErrorMessage(error), true);
      }
      return;
    }
    try {
      const screenStream = await session.startScreenShare();
      if (this.destroyed || this.session !== session) {
        screenStream.getTracks().forEach(track => track.stop());
        return;
      }
      this.isScreenSharing = true;
      if (this.localVideo?.nativeElement) this.localVideo.nativeElement.srcObject = screenStream;
      const screenTrack = screenStream.getVideoTracks()[0];
      screenTrack?.addEventListener('ended', () => {
        if (this.isScreenSharing) void this.toggleScreenShare();
      }, { once: true });
      await session.sendActivity('screenShare', 'on');
    } catch (error) {
      this.setStatus(this.getErrorMessage(error), true);
    }
  }

  async sendChat(event: Event): Promise<void> {
    event.preventDefault();
    const text = this.chatDraft.trim();
    const session = this.session;
    if (!session || !text || this.isSendingChat) return;
    this.isSendingChat = true;
    try {
      await session.sendActivity('chat', text);
      this.chatDraft = '';
    } catch (error) {
      this.setStatus(this.getErrorMessage(error), true);
    } finally {
      this.isSendingChat = false;
    }
  }

  async sendReaction(emoji: string): Promise<void> {
    const session = this.session;
    this.isReactionMenuOpen = false;
    if (!session) return;
    this.showReaction(`You ${emoji}`);
    await session.sendActivity('reaction', emoji).catch(error => {
      this.setStatus(this.getErrorMessage(error), true);
    });
  }

  async toggleRaiseHand(): Promise<void> {
    const session = this.session;
    if (!session) return;
    this.isHandRaised = !this.isHandRaised;
    await session.sendActivity('raiseHand', this.isHandRaised ? 'up' : 'down').catch(error => {
      this.isHandRaised = !this.isHandRaised;
      this.setStatus(this.getErrorMessage(error), true);
    });
  }

  private showReaction(message: string): void {
    this.reactionToast = message;
    if (this.reactionTimer !== undefined) window.clearTimeout(this.reactionTimer);
    this.reactionTimer = window.setTimeout(() => {
      this.reactionToast = '';
      this.reactionTimer = undefined;
    }, 2600);
  }

  async toggleCaptions(): Promise<void> {
    if (this.isCaptionsOn) {
      await this.stopCaptions();
      return;
    }
    const session = this.session;
    if (!session) return;
    this.captionDraft = '';
    this.lastSentCaption = '';
    this.isCaptionsOn = true;
    try {
      if (Capacitor.isNativePlatform()) {
        const { available } = await SpeechRecognition.available();
        if (!available) throw new Error('Device speech recognition is unavailable.');
        const permissions = await SpeechRecognition.checkPermissions();
        const granted = permissions.speechRecognition === 'granted'
          ? permissions
          : await SpeechRecognition.requestPermissions();
        if (granted.speechRecognition !== 'granted') throw new Error('Speech recognition permission was not granted.');
        this.nativeCaptionListener = await SpeechRecognition.addListener('partialResults', ({ matches }) => {
          const text = matches[0]?.trim();
          if (text) this.scheduleCaption(text);
        });
        await SpeechRecognition.start({ language: 'en-US', maxResults: 1, partialResults: true, popup: false });
      } else {
        const Recognition = window.SpeechRecognition ?? window.webkitSpeechRecognition;
        if (!Recognition) throw new Error('Live captions are not supported by this browser. Try a current Chrome browser.');
        const recognizer = new Recognition();
        recognizer.lang = 'en-US';
        recognizer.continuous = true;
        recognizer.interimResults = true;
        recognizer.onresult = event => {
          for (let index = event.resultIndex; index < event.results.length; index++) {
            const result = event.results[index];
            const text = result[0]?.transcript.trim();
            if (result.isFinal && text) this.scheduleCaption(text);
          }
        };
        recognizer.onerror = () => {
          if (this.isCaptionsOn) this.setStatus('Speech captions stopped. Check microphone permission and try again.', true);
        };
        recognizer.onend = () => {
          if (this.isCaptionsOn && this.browserCaptionRecognizer === recognizer) {
            window.setTimeout(() => {
              if (!this.isCaptionsOn || this.browserCaptionRecognizer !== recognizer) return;
              try {
                recognizer.start();
              } catch (error) {
                this.setStatus(this.getErrorMessage(error), true);
              }
            }, 250);
          }
        };
        this.browserCaptionRecognizer = recognizer;
        recognizer.start();
      }
      this.setStatus('Live captions are on. Captions use the device/browser speech service.');
    } catch (error) {
      this.isCaptionsOn = false;
      await this.stopCaptions();
      this.setStatus(this.getErrorMessage(error), true);
    }
  }

  private scheduleCaption(text: string): void {
    const cleanedText = text.trim().slice(0, 300);
    if (!cleanedText || cleanedText === this.lastSentCaption) return;
    this.captionDraft = cleanedText;
    if (this.captionPublishTimer !== undefined) window.clearTimeout(this.captionPublishTimer);
    this.captionPublishTimer = window.setTimeout(() => {
      this.captionPublishTimer = undefined;
      const session = this.session;
      const caption = this.captionDraft;
      if (!this.isCaptionsOn || !session || !caption || caption === this.lastSentCaption) return;
      this.lastSentCaption = caption;
      this.captionSpeaker = `${this.displayName} (You)`;
      this.captionText = caption;
      void session.sendCaption(caption).catch(error => this.setStatus(this.getErrorMessage(error), true));
    }, 850);
  }

  private async stopCaptions(): Promise<void> {
    this.isCaptionsOn = false;
    this.browserCaptionRecognizer && (this.browserCaptionRecognizer.onend = null);
    const browserRecognizer = this.browserCaptionRecognizer;
    this.browserCaptionRecognizer = undefined;
    try {
      browserRecognizer?.stop();
    } catch (error) {
      console.error('Could not stop browser speech captions.', error);
    }
    if (this.nativeCaptionListener) {
      const listener = this.nativeCaptionListener;
      this.nativeCaptionListener = undefined;
      await listener.remove().catch(error => console.error('Could not remove the captions listener.', error));
      await SpeechRecognition.stop().catch(error => console.error('Could not stop device speech captions.', error));
    }
    if (this.captionPublishTimer !== undefined) {
      window.clearTimeout(this.captionPublishTimer);
      this.captionPublishTimer = undefined;
    }
    this.captionDraft = '';
  }

  async shareInvite(): Promise<void> {
    if (!this.inviteUrl || this.isSharing) return;
    this.isSharing = true;
    const shareText = `Join my ClipVault live meeting.\nInvite link: ${this.inviteUrl}\nRoom code: ${this.roomName}`;
    const nativeShareAvailable = typeof navigator.share === 'function';
    try {
      if (Capacitor.isNativePlatform()) {
        await Share.share({ title: 'Join my ClipVault meeting', text: shareText, dialogTitle: 'Invite to meeting' });
      } else if (nativeShareAvailable) {
        await navigator.share({ title: 'Join my ClipVault meeting', text: shareText });
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(shareText);
        this.setStatus('Invite and room code copied to the clipboard.');
      } else {
        throw new Error('Sharing is not available on this device.');
      }
      if (Capacitor.isNativePlatform() || nativeShareAvailable) this.setStatus('Invite shared. The message includes a room-code fallback.');
    } catch (error) {
      if (error instanceof Error && (error.name === 'AbortError' || error.message === 'Share canceled')) return;
      this.setStatus(this.getErrorMessage(error), true);
    } finally {
      this.isSharing = false;
    }
  }

  async leaveClass(): Promise<void> {
    await this.stopCaptions();
    const session = this.session;
    this.session = undefined;
    if (session) {
      session.onStateChange = undefined;
      session.onRemoteTrack = undefined;
      session.onRemoteNameChange = undefined;
      session.onActivity = undefined;
      session.onError = undefined;
      await session.close().catch(error => {
        console.error('Could not clean up the peer-to-peer live call.', error);
        this.setStatus('Call ended, but Firebase could not clear its temporary room data.', true);
      });
    }
    this.finishCall('You left the meeting.');
  }

  private finishCall(message: string): void {
    if (this.meetingTimer !== undefined) window.clearInterval(this.meetingTimer);
    this.meetingTimer = undefined;
    this.elapsedSeconds = 0;
    this.isCallOpen = false;
    this.isConnected = false;
    this.isHost = false;
    this.isScreenSharing = false;
    this.isRemoteScreenSharing = false;
    this.isHandRaised = false;
    this.isRemoteHandRaised = false;
    this.hasRemoteVideo = false;
    this.activePanel = 'people';
    this.setStatus(message);
  }

  private setStatus(message: string, isError = false): void {
    this.status = message;
    this.hasError = isError;
  }

  private getErrorMessage(error: unknown): string {
    if (error instanceof Error) {
      const message = error.message.toLowerCase();
      if (message.includes('permission_denied') || message.includes('permission denied')) {
        return 'Firebase denied access to live meeting features. Publish the updated Realtime Database rules from the README.';
      }
      if (message.includes('auth/operation-not-allowed')) {
        return 'Enable Anonymous sign-in in Firebase Authentication to use peer-to-peer calls.';
      }
      return error.message;
    }
    return 'Could not complete the meeting action.';
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    void this.stopCaptions();
    const timers = [this.meetingTimer, this.captionTimer, this.captionPublishTimer, this.reactionTimer];
    for (const timer of timers) if (timer !== undefined) window.clearTimeout(timer);
    if (this.meetingTimer !== undefined) window.clearInterval(this.meetingTimer);
    const session = this.session;
    this.session = undefined;
    if (session) {
      session.onStateChange = undefined;
      session.onRemoteTrack = undefined;
      session.onRemoteNameChange = undefined;
      session.onActivity = undefined;
      session.onError = undefined;
      void session.close().catch(error => console.error('Could not close the live meeting.', error));
    }
  }
}
