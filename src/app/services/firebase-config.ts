import type { FirebaseOptions } from 'firebase/app';

export const firebaseWebConfig: FirebaseOptions = {
  apiKey: "AIzaSyAB-9F7n7qfuQocCm8gcwvdtdMWsQeJGDo",
  authDomain: "clipvoult-dda5b.firebaseapp.com",
  projectId: "clipvoult-dda5b",
  appId: "1:99217859267:android:a180c653d6d7d82676f876"
};

export const firebaseRealtimeDatabaseUrl = 'https://clipvoult-dda5b-default-rtdb.asia-southeast1.firebasedatabase.app';

export function isFirebaseWebConfigured(): boolean {
  return Boolean(
    firebaseWebConfig.apiKey &&
      firebaseWebConfig.authDomain &&
      firebaseWebConfig.projectId &&
      firebaseWebConfig.appId
  );
}
