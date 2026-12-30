import { Injectable } from '@angular/core';
import { getApps, initializeApp } from 'firebase/app';
import { getAuth, signInAnonymously } from 'firebase/auth';
import {
  get,
  getDatabase,
  onChildAdded,
  onDisconnect,
  onValue,
  push,
  ref,
  remove,
  set,
  type Database,
  type Unsubscribe
} from 'firebase/database';
import { firebaseRealtimeDatabaseUrl, firebaseWebConfig } from '../services/firebase-config';

export type LivePeerRole = 'host' | 'guest';
export type LivePeerState = 'connecting' | 'connected' | 'disconnected' | 'failed' | 'closed';
export type LivePeerActivityKind = 'chat' | 'reaction' | 'raiseHand' | 'caption' | 'screenShare';

export interface LivePeerActivity {
  id: string;
  senderUid: string;
  kind: LivePeerActivityKind;
  value: string;
  createdAt: number;
}

export interface LivePeerSession {
  readonly roomId: string;
  readonly role: LivePeerRole;
  readonly localUid: string;
  readonly localStream: MediaStream;
  readonly remoteStream: MediaStream;
  readonly state: LivePeerState;
  remoteName: string;
  readonly canShareScreen: boolean;
  onStateChange?: (state: LivePeerState) => void;
  onRemoteTrack?: () => void;
  onRemoteNameChange?: (name: string) => void;
  onActivity?: (activity: LivePeerActivity) => void;
  onError?: (message: string) => void;
  startScreenShare(): Promise<MediaStream>;
  stopScreenShare(): Promise<MediaStream>;
  sendActivity(kind: Exclude<LivePeerActivityKind, 'caption'>, value: string): Promise<void>;
  sendCaption(value: string): Promise<void>;
  close(): Promise<void>;
}

interface FirebaseSession {
  database: Database;
  uid: string;
}

interface RoomSignal {
  hostUid?: string;
  hostName?: string;
  guestUid?: string;
  guestName?: string;
  offer?: RTCSessionDescriptionInit;
  answer?: RTCSessionDescriptionInit;
}

class PeerSession implements LivePeerSession {
  state: LivePeerState = 'connecting';
  remoteName: string;
  onStateChange?: (state: LivePeerState) => void;
  onRemoteTrack?: () => void;
  onRemoteNameChange?: (name: string) => void;
  onError?: (message: string) => void;
  private activityListener?: (activity: LivePeerActivity) => void;
  private readonly pendingActivities: LivePeerActivity[] = [];
  private readonly unsubscribers: Unsubscribe[] = [];
  private pendingCandidates: RTCIceCandidateInit[] = [];
  private closed = false;
  private screenStream?: MediaStream;
  private readonly videoSender?: RTCRtpSender;

  get canShareScreen(): boolean {
    return typeof navigator !== 'undefined' && typeof navigator.mediaDevices?.getDisplayMedia === 'function';
  }

  set onActivity(listener: ((activity: LivePeerActivity) => void) | undefined) {
    this.activityListener = listener;
    if (!listener) return;
    for (const activity of this.pendingActivities.splice(0)) listener(activity);
  }

  get onActivity(): ((activity: LivePeerActivity) => void) | undefined {
    return this.activityListener;
  }

  constructor(
    readonly roomId: string,
    readonly role: LivePeerRole,
    readonly localUid: string,
    readonly localStream: MediaStream,
    readonly remoteStream: MediaStream,
    private readonly peer: RTCPeerConnection,
    private readonly database: Database,
    remoteName: string,
    private readonly cleanupSignal: () => Promise<void>
  ) {
    this.remoteName = remoteName;
    this.videoSender = this.peer.getSenders().find(sender => sender.track?.kind === 'video');
    this.peer.onconnectionstatechange = () => {
      const state = this.peer.connectionState;
      if (state === 'connected' || state === 'disconnected' || state === 'failed' || state === 'closed') {
        this.state = state;
        this.onStateChange?.(state);
      }
    };
    this.peer.ontrack = event => {
      const tracks = event.streams[0]?.getTracks() ?? [event.track];
      for (const track of tracks) {
        if (!this.remoteStream.getTracks().some(existing => existing.id === track.id)) {
          this.remoteStream.addTrack(track);
          this.onRemoteTrack?.();
        }
      }
    };
  }

  addUnsubscriber(unsubscribe: Unsubscribe): void {
    this.unsubscribers.push(unsubscribe);
  }

  setRemoteName(name: string): void {
    this.remoteName = name.trim() || 'Participant';
    this.onRemoteNameChange?.(this.remoteName);
  }

  emitActivity(activity: LivePeerActivity): void {
    if (this.activityListener) this.activityListener(activity);
    else this.pendingActivities.push(activity);
  }

  async sendActivity(kind: Exclude<LivePeerActivityKind, 'caption'>, value: string): Promise<void> {
    const trimmedValue = value.trim();
    if (!trimmedValue || trimmedValue.length > 1000) {
      throw new Error('Meeting messages must contain 1–1000 characters.');
    }
    const activityRef = push(ref(this.database, `liveRooms/${this.roomId}/activity`));
    await set(activityRef, {
      senderUid: this.localUid,
      kind,
      value: trimmedValue,
      createdAt: Date.now()
    });
  }

  async sendCaption(value: string): Promise<void> {
    const text = value.trim();
    if (!text || text.length > 300) throw new Error('Caption text must contain 1–300 characters.');
    await set(ref(this.database, `liveRooms/${this.roomId}/captions/${this.localUid}`), {
      text,
      updatedAt: Date.now()
    });
  }

  async startScreenShare(): Promise<MediaStream> {
    if (!this.canShareScreen) throw new Error('Screen sharing is not available in this browser or Android WebView.');
    if (this.screenStream) return this.screenStream;
    if (!this.videoSender) throw new Error('The peer connection has no video track to replace.');

    const screenStream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
    const screenTrack = screenStream.getVideoTracks()[0];
    if (!screenTrack) {
      screenStream.getTracks().forEach(track => track.stop());
      throw new Error('No screen video was selected.');
    }
    try {
      await this.videoSender.replaceTrack(screenTrack);
      this.screenStream = screenStream;
      return screenStream;
    } catch (error) {
      screenStream.getTracks().forEach(track => track.stop());
      throw error;
    }
  }

  async stopScreenShare(): Promise<MediaStream> {
    const screenStream = this.screenStream;
    if (!screenStream) return this.localStream;
    if (!this.videoSender) throw new Error('The peer connection has no video track to restore.');
    await this.videoSender.replaceTrack(this.localStream.getVideoTracks()[0] ?? null);
    this.screenStream = undefined;
    screenStream.getTracks().forEach(track => track.stop());
    return this.localStream;
  }

  async setRemoteDescription(description: RTCSessionDescriptionInit): Promise<void> {
    await this.peer.setRemoteDescription(new RTCSessionDescription(description));
    const queuedCandidates = this.pendingCandidates;
    this.pendingCandidates = [];
    for (const candidate of queuedCandidates) {
      await this.peer.addIceCandidate(new RTCIceCandidate(candidate));
    }
  }

  async addRemoteCandidate(candidate: RTCIceCandidateInit): Promise<void> {
    if (this.closed) return;
    if (!this.peer.remoteDescription) {
      this.pendingCandidates.push(candidate);
      return;
    }
    await this.peer.addIceCandidate(new RTCIceCandidate(candidate));
  }

  async close(): Promise<void> {
    if (this.closed) return;
    this.closed = true;
    for (const unsubscribe of this.unsubscribers.splice(0)) unsubscribe();
    this.peer.onicecandidate = null;
    this.peer.ontrack = null;
    this.peer.onconnectionstatechange = null;
    this.peer.close();
    this.screenStream?.getTracks().forEach(track => track.stop());
    this.localStream.getTracks().forEach(track => track.stop());
    this.remoteStream.getTracks().forEach(track => track.stop());
    this.state = 'closed';
    this.onStateChange?.('closed');
    await this.cleanupSignal();
  }

  reportError(error: unknown): void {
    this.onError?.(error instanceof Error ? error.message : 'A live-call signaling operation failed.');
  }
}

@Injectable({ providedIn: 'root' })
export class LivePeerService {
  async startHost(roomId: string, displayName: string): Promise<LivePeerSession> {
    this.validateFirebaseConfiguration();
    const localStream = await this.captureLocalMedia();
    let peer: RTCPeerConnection | undefined;
    let roomCreated = false;
    let database: Database | undefined;
    const roomPath = `liveRooms/${roomId}`;

    try {
      const firebase = await this.getFirebaseSession();
      database = firebase.database;
      const roomRef = ref(database, roomPath);
      const hostCandidatesRef = ref(database, `${roomPath}/hostCandidates`);
      const peerSetup = this.createPeer(localStream);
      peer = peerSetup.peer;
      let session: PeerSession | undefined;
      let roomReady = false;
      const queuedCandidates: RTCIceCandidateInit[] = [];

      const sendCandidate = (candidate: RTCIceCandidateInit) => {
        if (!roomReady) {
          queuedCandidates.push(candidate);
          return;
        }
        void this.writeCandidate(hostCandidatesRef, candidate).catch(error => session?.reportError(error));
      };
      peer.onicecandidate = event => {
        if (event.candidate) sendCandidate(event.candidate.toJSON());
      };

      const offer = await peer.createOffer();
      await peer.setLocalDescription(offer);
      const localDescription = peer.localDescription?.toJSON();
      if (!localDescription) throw new Error('Could not create the live-call offer.');
      await set(roomRef, {
        hostUid: firebase.uid,
        hostName: displayName,
        createdAt: Date.now(),
        offer: localDescription
      });
      roomCreated = true;
      await onDisconnect(roomRef).remove();

      const liveSession = new PeerSession(
        roomId, 'host', firebase.uid, localStream, peerSetup.remoteStream, peer, database, 'Participant',
        async () => {
          await remove(roomRef);
        }
      );
      session = liveSession;
      roomReady = true;
      for (const candidate of queuedCandidates) await this.writeCandidate(hostCandidatesRef, candidate);

      const answerRef = ref(database, `${roomPath}/answer`);
      liveSession.addUnsubscriber(onValue(answerRef, snapshot => {
        const answer = snapshot.val() as RTCSessionDescriptionInit | null;
        if (!answer || peer?.remoteDescription) return;
        void liveSession.setRemoteDescription(answer).catch(error => liveSession.reportError(error));
      }));
      liveSession.addUnsubscriber(this.listenForCandidates(
        ref(database, `${roomPath}/guestCandidates`),
        liveSession
      ));
      liveSession.addUnsubscriber(onValue(ref(database, `${roomPath}/guestName`), snapshot => {
        const name = snapshot.val();
        if (typeof name === 'string') liveSession.setRemoteName(name);
      }));
      let guestCaptionUnsubscribe: Unsubscribe | undefined;
      const guestUidUnsubscribe = onValue(ref(database, `${roomPath}/guestUid`), snapshot => {
        const guestUid = snapshot.val();
        if (typeof guestUid !== 'string' || guestCaptionUnsubscribe) return;
        guestCaptionUnsubscribe = this.listenForCaption(
          ref(firebase.database, `${roomPath}/captions/${guestUid}`),
          guestUid,
          liveSession
        );
      });
      liveSession.addUnsubscriber(() => {
        guestUidUnsubscribe();
        guestCaptionUnsubscribe?.();
      });
      liveSession.addUnsubscriber(this.listenForActivity(
        ref(database, `${roomPath}/activity`),
        liveSession
      ));
      liveSession.addUnsubscriber(onValue(ref(database, `${roomPath}/ended`), snapshot => {
        if (snapshot.val() === true) void liveSession.close().catch(error => liveSession.reportError(error));
      }));
      return liveSession;
    } catch (error) {
      peer?.close();
      localStream.getTracks().forEach(track => track.stop());
      if (roomCreated && database) {
        await remove(ref(database, roomPath)).catch(cleanupError => {
          console.error('Could not clean up the failed live room.', cleanupError);
        });
      }
      throw error;
    }
  }

  async joinRoom(roomId: string, displayName: string): Promise<LivePeerSession> {
    this.validateFirebaseConfiguration();
    const localStream = await this.captureLocalMedia();
    let peer: RTCPeerConnection | undefined;
    let guestUidRef: ReturnType<typeof ref> | undefined;
    let session: PeerSession | undefined;
    const roomPath = `liveRooms/${roomId}`;

    try {
      const firebase = await this.getFirebaseSession();
      const roomRef = ref(firebase.database, roomPath);
      guestUidRef = ref(firebase.database, `${roomPath}/guestUid`);
      await set(guestUidRef, firebase.uid);
      await set(ref(firebase.database, `${roomPath}/guestName`), displayName);
      await onDisconnect(ref(firebase.database, `${roomPath}/ended`)).set(true);
      const roomSnapshot = await get(roomRef);
      const room = roomSnapshot.val() as RoomSignal | null;
      if (!room?.hostUid || room.hostUid === firebase.uid || !room.offer?.sdp) {
        throw new Error('This live room is unavailable or the invite link is invalid.');
      }

      const peerSetup = this.createPeer(localStream);
      peer = peerSetup.peer;
      session = new PeerSession(
        roomId, 'guest', firebase.uid, localStream, peerSetup.remoteStream, peer,
        firebase.database, room.hostName || 'Host',
        async () => {
          await set(ref(firebase.database, `${roomPath}/ended`), true);
        }
      );
      await session.setRemoteDescription(room.offer);

      const guestCandidatesRef = ref(firebase.database, `${roomPath}/guestCandidates`);
      peer.onicecandidate = event => {
        if (!event.candidate) return;
        void this.writeCandidate(guestCandidatesRef, event.candidate.toJSON())
          .catch(error => session?.reportError(error));
      };

      const answer = await peer.createAnswer();
      await peer.setLocalDescription(answer);
      const localDescription = peer.localDescription?.toJSON();
      if (!localDescription) throw new Error('Could not create the live-call answer.');
      await set(ref(firebase.database, `${roomPath}/answer`), localDescription);
      session.addUnsubscriber(this.listenForCandidates(
        ref(firebase.database, `${roomPath}/hostCandidates`),
        session
      ));
      session.addUnsubscriber(this.listenForActivity(
        ref(firebase.database, `${roomPath}/activity`),
        session
      ));
      session.addUnsubscriber(this.listenForCaption(
        ref(firebase.database, `${roomPath}/captions/${room.hostUid}`),
        room.hostUid,
        session
      ));
      return session;
    } catch (error) {
      if (session) {
        await session.close().catch(cleanupError => {
          console.error('Could not signal that the guest left the failed room.', cleanupError);
        });
      } else {
        peer?.close();
        localStream.getTracks().forEach(track => track.stop());
        if (guestUidRef) {
          await remove(guestUidRef).catch(cleanupError => {
            console.error('Could not release the guest slot after a failed join.', cleanupError);
          });
        }
      }
      throw error;
    }
  }

  private async getFirebaseSession(): Promise<FirebaseSession> {
    const databaseUrl = this.validateFirebaseConfiguration();
    const app = getApps().find(existing => existing.name === '[DEFAULT]')
      ?? initializeApp(firebaseWebConfig);
    const auth = getAuth(app);
    const user = auth.currentUser ?? (await signInAnonymously(auth)).user;
    if (!user) throw new Error('Firebase could not create a temporary identity for this call.');
    return { database: getDatabase(app, databaseUrl), uid: user.uid };
  }

  private validateFirebaseConfiguration(): string {
    const databaseUrl = firebaseRealtimeDatabaseUrl.trim() || firebaseWebConfig.databaseURL;
    if (!firebaseWebConfig.apiKey || !firebaseWebConfig.authDomain || !firebaseWebConfig.projectId) {
      throw new Error('Complete the Firebase Web app settings in src/app/services/firebase-config.ts first.');
    }
    if (!databaseUrl) {
      throw new Error('Add your Firebase Realtime Database URL to src/app/services/firebase-config.ts first.');
    }
    return databaseUrl;
  }

  private async captureLocalMedia(): Promise<MediaStream> {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('This device or browser does not support live camera and microphone access.');
    }
    return navigator.mediaDevices.getUserMedia({ audio: true, video: true });
  }

  private createPeer(localStream: MediaStream): { peer: RTCPeerConnection; remoteStream: MediaStream } {
    if (typeof RTCPeerConnection === 'undefined') {
      throw new Error('Peer-to-peer video calls are not supported on this device.');
    }
    const peer = new RTCPeerConnection({
      iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
    });
    const remoteStream = new MediaStream();
    for (const track of localStream.getTracks()) peer.addTrack(track, localStream);
    return { peer, remoteStream };
  }

  private async writeCandidate(
    candidatesRef: ReturnType<typeof ref>,
    candidate: RTCIceCandidateInit
  ): Promise<void> {
    const candidateRef = push(candidatesRef);
    await set(candidateRef, candidate);
  }

  private listenForCandidates(candidatesRef: ReturnType<typeof ref>, session: PeerSession): Unsubscribe {
    return onChildAdded(candidatesRef, snapshot => {
      const candidate = snapshot.val() as RTCIceCandidateInit | null;
      if (!candidate?.candidate) return;
      void session.addRemoteCandidate(candidate).catch(error => session.reportError(error));
    });
  }

  private listenForActivity(activityRef: ReturnType<typeof ref>, session: PeerSession): Unsubscribe {
    return onChildAdded(activityRef, snapshot => {
      const value = snapshot.val() as Partial<LivePeerActivity> | null;
      if (
        !value ||
        typeof value.senderUid !== 'string' ||
        typeof value.value !== 'string' ||
        typeof value.createdAt !== 'number' ||
        !['chat', 'reaction', 'raiseHand', 'screenShare'].includes(value.kind ?? '')
      ) return;
      session.emitActivity({
        id: snapshot.key ?? '',
        senderUid: value.senderUid,
        kind: value.kind as LivePeerActivityKind,
        value: value.value,
        createdAt: value.createdAt
      });
    });
  }

  private listenForCaption(
    captionRef: ReturnType<typeof ref>,
    senderUid: string,
    session: PeerSession
  ): Unsubscribe {
    return onValue(captionRef, snapshot => {
      const caption = snapshot.val() as { text?: unknown; updatedAt?: unknown } | null;
      if (typeof caption?.text !== 'string' || typeof caption.updatedAt !== 'number') return;
      session.emitActivity({
        id: `caption-${senderUid}`,
        senderUid,
        kind: 'caption',
        value: caption.text,
        createdAt: caption.updatedAt
      });
    });
  }
}
