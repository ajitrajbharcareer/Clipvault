import { Injectable } from '@angular/core';
import { Capacitor } from '@capacitor/core';
import { FirebaseAuthentication, type User } from '@capacitor-firebase/authentication';
import { getApps, initializeApp } from 'firebase/app';
import { firebaseWebConfig, isFirebaseWebConfigured } from './firebase-config';

const googleDriveFileScope = 'https://www.googleapis.com/auth/drive.file';

@Injectable({ providedIn: 'root' })
export class GoogleAuthService {
  get isNative(): boolean {
    return Capacitor.isNativePlatform();
  }

  get isWebConfigured(): boolean {
    return isFirebaseWebConfigured();
  }

  async getCurrentUser(): Promise<User | null> {
    this.prepareWebAuth();
    const result = await FirebaseAuthentication.getCurrentUser();
    return result.user;
  }

  async signIn(): Promise<User> {
    this.prepareWebAuth();
    const platform = Capacitor.getPlatform();
    const result = platform === 'android'
      ? await FirebaseAuthentication.signInWithGoogle({
          useCredentialManager: false,
          scopes: [googleDriveFileScope]
        })
      : platform === 'web'
        ? await FirebaseAuthentication.signInWithGoogle({
            mode: 'popup',
            scopes: [googleDriveFileScope]
          })
        : await FirebaseAuthentication.signInWithGoogle({ scopes: [googleDriveFileScope] });
    if (!result.user) {
      throw new Error('Google sign-in finished without a user profile.');
    }
    return result.user;
  }

  async requestDriveAccessToken(): Promise<string> {
    this.prepareWebAuth();
    const platform = Capacitor.getPlatform();
    const currentUser = await this.getCurrentUser();
    const result = await FirebaseAuthentication.signInWithGoogle({
      scopes: [googleDriveFileScope],
      ...(platform === 'android' ? { useCredentialManager: false } : {}),
      ...(platform === 'web' ? { mode: 'popup' as const } : {}),
      ...(currentUser?.email
        ? { customParameters: [{ key: 'login_hint', value: currentUser.email }] }
        : {})
    });
    const accessToken = result.credential?.accessToken;
    if (!accessToken) {
      throw new Error('Google did not return a Drive access token. Please approve Drive access and try again.');
    }
    return accessToken;
  }

  async signOut(): Promise<void> {
    this.prepareWebAuth();
    await FirebaseAuthentication.signOut();
  }

  private prepareWebAuth(): void {
    if (this.isNative) return;
    if (!isFirebaseWebConfigured()) {
      throw new Error('Add the Firebase Web app values to src/app/services/firebase-config.ts to enable browser sign-in.');
    }

    if (!getApps().some(app => app.name === '[DEFAULT]')) {
      initializeApp(firebaseWebConfig);
    }
  }
}
