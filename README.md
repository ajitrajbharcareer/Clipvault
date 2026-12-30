# ClipVault — Ionic Angular + Capacitor starter

A mobile-first template for authorized direct-media downloads, with an AdMob integration scaffold.
It deliberately does **not** download YouTube videos or bypass YouTube's access controls. For your own eligible uploads, use YouTube Studio or YouTube's official download features.

## Requirements
- Node.js LTS and npm
- Ionic CLI: `npm install -g @ionic/cli`
- Android Studio for Android builds
- Xcode on macOS for iOS builds

## Install and run
```bash
npm install
npm install -D @capacitor/cli
ionic serve
```

## Add native platforms
```bash
npx cap add android
npx cap add ios
npm run build
npx cap sync
npx cap open android
# or
npx cap open ios
```

`npm install` applies a small `patch-package` compatibility patch for `@capacitor-community/device` on Android Gradle Plugin 9. Keep the patch in `patches/` until the plugin includes this fix upstream.

## AdMob setup (important)
The Ad format studio demonstrates banner, interstitial, rewarded, and rewarded-interstitial ads using Google's platform-specific **test unit IDs**. Test ads run only in the native app; the browser renders a visual preview. The current AdMob plugin does not expose native or app-open ads.

1. Create an AdMob app and ad units in your own Google AdMob account before release.
2. Update the test ID map in `src/app/services/ad.service.ts` with your own unit IDs only for a properly configured production build.
3. Keep test IDs and `isTesting: true` during development. Never click live ads or use production ads during development.
4. Configure the AdMob App ID in the native Android manifest and iOS `Info.plist` as required by the plugin's current setup guide.
5. Follow Google's consent, privacy, child-directed treatment, and app-ads.txt requirements where applicable.

Plugin documentation: https://github.com/capacitor-community/admob

## Download behavior
The sample validates a URL and hands an authorized direct media URL to the browser using an anchor with a `download` hint. Cross-origin servers may ignore the filename hint or open the file instead. For a production native download manager, implement a server/provider API that has explicit download authorization, then use a maintained Capacitor filesystem/download plugin and handle storage permissions appropriately.

YouTube URLs are intentionally rejected. Do not add code that extracts streams or circumvents platform restrictions.

## UI reference library
The redesigned home is split into desktop sidebar and mobile tabs: overview, device storage, files/capture, media, live classroom, charts, forms, tables, ads, and reusable components. The screens are composed from standalone cards in `src/app/ui-kit/`, exported through its `index.ts` barrel. Shared responsive styles live in `src/app/ui-kit/ui-kit.scss`.

The clock uses the device's local time. Device storage uses `@capacitor-community/device` and displays OS-reported total/free space in the native Android or iOS app; browser previews intentionally report that device-wide storage is unavailable rather than showing a fake total. The app reads capacity metadata only and does not enumerate other apps' private files. Activity and category charts are labeled sample data, with hover/focus details.

On Android 7.1 and later, long-press the ClipVault app icon and choose **Scan QR** for a launcher shortcut that opens the native QR scanner. The first scan may ask Google Play services to install its barcode-scanning module; retry the scan after setup completes. The scanner is also available in the Files & capture section.

The Forms section includes Google sign-in through Firebase Authentication. Android uses the Firebase native provider; the browser uses a popup. The Android app ID is `com.ajitrajbhar.clipvault`, so its `google-services.json` must belong to that package. Add the Firebase Web app's public `apiKey`, `authDomain`, `projectId`, and Web `appId` values to `src/app/services/firebase-config.ts` to enable browser sign-in. Enable Google in Firebase Authentication and register the Android app's SHA-1 fingerprint in Firebase; download an updated `google-services.json` after changing Firebase app settings. For Android error 10 (`DEVELOPER_ERROR`), verify the signing SHA-1 and that the downloaded file contains a Web OAuth client (`client_type: 3`). No OAuth secrets belong in the client app.

Google sign-in requests the limited `drive.file` scope, which lets ClipVault create and access files it uploads without granting access to the user's entire Drive. The Photo studio and media player upload selected images, videos, and audio directly to the signed-in Google account's Drive; a fresh access token is obtained when an upload is started, but Google normally does not ask for consent again unless access was revoked or has to be renewed. The Music player can also record a voice clip locally after microphone permission is granted; the recording is uploaded only when the user taps **Upload to Drive**. Android requests microphone permission only when **Record voice** is tapped. The app displays the returned Drive link; persist that link in your own database if needed. Media bytes are not sent to ClipVault or Firebase Storage. Enable the Google Drive API in the linked Google Cloud project and configure the Google OAuth consent screen for this scope. Files remain private in the user's Drive unless the user changes sharing settings.

The job and contact forms demonstrate client-side validation only: submissions are not uploaded or sent to a backend. The applicant table supports search, status filtering, sorting, pagination, a detail view, and CSV export using sample records. Choosing a file in the File upload card uploads it directly to the user's Drive only after the user starts that action; media previews stay local until uploaded. Camera access is requested only when **Take a photo** is tapped, and existing photos/media use the system picker. Photo/video recording uses the device capture flow where supported. No broad storage or phone-call permission is used.

The **Ask ClipVault** button opens a compact listening orb and automatically starts listening; no second mic tap is needed. After it recognizes and handles a command, the orb closes. It can navigate sections, start the QR scanner, capture a hands-free selfie/photo, open the photo/file/media pickers, upload selected media to Drive, control table search/sort/export/pages, refresh storage, and capture/save screenshots. Try commands such as “take selfie and upload,” “record voice for 10 seconds and upload,” “capture screenshot and save,” “show Rohan’s data,” “sign in with Google,” and “export report.” It uses local command matching rather than an AI chatbot; speech recognition is provided by the device's speech service and requires microphone permission when first used. Recognition availability and audio handling depend on that service. Android permission and Google consent prompts, file pickers, and the video recorder may still require touch or Android accessibility controls; the helper does not control other apps or provide a background wake word.

## Live classroom setup

The **Live classroom** section uses browser WebRTC to send audio/video directly between two ClipVault installations. Firebase Realtime Database carries only temporary offer/answer and network-candidate data needed to connect. It is not a recording or media server; ClipVault does not save the call or upload video to Drive. The host can share a `clipvault://live?room=...` invite, which opens the join screen in the Android app.

This avoids a paid conferencing/media server, but it is not infrastructure-free: Firebase Realtime Database is used for signaling and Google's public STUN service helps devices find a direct route. Firebase's free quota may be sufficient for light use, but usage beyond the free tier can require billing. Without a TURN relay, some networks (including restrictive corporate/mobile networks) cannot establish a direct connection. This version is limited to one host and one guest; peer-to-peer mesh does not scale well to a classroom with many participants. Both people need ClipVault installed.

### One-time Firebase setup

1. In Firebase Console, create a **Realtime Database** for the same project used by ClipVault. Copy its exact database URL (the URL depends on the region you select) into `firebaseRealtimeDatabaseUrl` in `src/app/services/firebase-config.ts`.
2. In Authentication, enable the **Anonymous** sign-in provider. The call uses temporary Firebase identities; it does not request Google Drive access.
3. Use the Firebase Web app's `apiKey`, `authDomain`, `projectId`, and Web `appId` in `firebaseWebConfig` in `src/app/services/firebase-config.ts`.
4. Add these rules in Realtime Database → Rules. If the project already has rules, merge `liveRooms` into them instead of replacing unrelated rules:
   ```json
   {
     "rules": {
       "liveRooms": {
         "$roomId": {
           ".read": "auth != null && (data.child('hostUid').val() == auth.uid || data.child('guestUid').val() == auth.uid)",
           ".write": "auth != null && ((!data.exists() && newData.child('hostUid').val() == auth.uid) || (data.child('hostUid').val() == auth.uid && !newData.exists()))",
           ".validate": "!newData.exists() || (newData.child('hostUid').isString() && newData.child('createdAt').isNumber() && newData.child('offer').child('type').val() == 'offer' && newData.child('offer').child('sdp').isString())",
           "guestUid": {
             ".write": "auth != null && ((!data.exists() && newData.val() == auth.uid && root.child('liveRooms').child($roomId).child('hostUid').val() != auth.uid && root.child('liveRooms').child($roomId).child('guestUid').val() == null) || (data.val() == auth.uid && !newData.exists()))",
             ".validate": "!newData.exists() || newData.isString()"
           },
           "guestName": {
             ".write": "auth != null && root.child('liveRooms').child($roomId).child('guestUid').val() == auth.uid",
             ".validate": "newData.isString() && newData.val().length <= 32"
           },
           "answer": {
             ".write": "auth != null && root.child('liveRooms').child($roomId).child('guestUid').val() == auth.uid && !data.exists()",
             ".validate": "newData.child('type').val() == 'answer' && newData.child('sdp').isString()"
           },
           "ended": {
             ".write": "auth != null && (root.child('liveRooms').child($roomId).child('hostUid').val() == auth.uid || root.child('liveRooms').child($roomId).child('guestUid').val() == auth.uid)",
             ".validate": "newData.val() == true"
           },
           "hostCandidates": {
             "$candidateId": {
               ".write": "auth != null && root.child('liveRooms').child($roomId).child('hostUid').val() == auth.uid",
               ".validate": "newData.child('candidate').isString()"
             }
           },
           "guestCandidates": {
             "$candidateId": {
               ".write": "auth != null && root.child('liveRooms').child($roomId).child('guestUid').val() == auth.uid",
               ".validate": "newData.child('candidate').isString()"
             }
           },
           "activity": {
             "$activityId": {
               ".write": "auth != null && (root.child('liveRooms').child($roomId).child('hostUid').val() == auth.uid || root.child('liveRooms').child($roomId).child('guestUid').val() == auth.uid)",
               ".validate": "newData.hasChildren(['senderUid', 'kind', 'value', 'createdAt']) && newData.child('senderUid').val() == auth.uid && (newData.child('kind').val() == 'chat' || newData.child('kind').val() == 'reaction' || newData.child('kind').val() == 'raiseHand' || newData.child('kind').val() == 'screenShare') && newData.child('value').isString() && newData.child('value').val().length <= 1000 && newData.child('createdAt').isNumber()"
             }
           },
           "captions": {
             "$uid": {
               ".write": "auth != null && $uid == auth.uid && (root.child('liveRooms').child($roomId).child('hostUid').val() == auth.uid || root.child('liveRooms').child($roomId).child('guestUid').val() == auth.uid)",
               ".validate": "newData.hasChildren(['text', 'updatedAt']) && newData.child('text').isString() && newData.child('text').val().length <= 300 && newData.child('updatedAt').isNumber()"
             }
           }
         }
       }
     }
   }
   ```

Rooms are random and the rules limit each room to one guest. The host's room is removed when the host disconnects or leaves. Chat, reactions, hand state, and captions are temporary signaling data in Realtime Database and are removed with the room. Do not change these rules to public read/write access. Realtime Database setup is required before calls can start.

The room-level `.write` rule binds room creation to the host UID. The room-level `.validate` rule intentionally checks only the room shape: guests must be allowed to write authorized child fields such as `guestUid` and `answer` without failing a room-level UID comparison.

The meeting interface includes microphone/camera toggles, invite sharing, chat, reactions, raised-hand state, opt-in speech captions, and screen sharing on supported desktop browsers. Captions depend on the platform speech-recognition service; caption text is sent to the other participant over Firebase, while audio/video remain peer-to-peer. Screen sharing and captions may not be available in every mobile WebView. There is no recording, media server, TURN relay, or support for more than two participants. Use HTTPS (or localhost during development) for browser camera/microphone access.

## iOS setup

The iOS Capacitor project is in `ios/App`. Its minimum deployment target is iOS 15.5 because the QR scanner's Google ML Kit dependency requires it. The generated `Info.plist` includes camera, microphone, photo-library, and test AdMob settings, and `PrivacyInfo.xcprivacy` declares the disk-space API reason required by `@capacitor-community/device`.

Install the full Xcode application on macOS, select an iOS signing team in Xcode, then run:
```bash
npx cap sync ios
npx cap open ios
```

Native Google sign-in is configured for bundle ID `com.ajitrajbhar.clipvault` with `GoogleService-Info.plist` in the Xcode app target and its `REVERSED_CLIENT_ID` registered as a URL scheme in `Info.plist`. If you replace the plist with a new Firebase iOS app config, update the URL scheme to match. The Android `google-services.json` cannot replace this iOS configuration.

## Before publishing
- Change `appId` in `capacitor.config.ts` to your reverse-domain identifier.
- Add app icon and splash assets.
- Add a privacy policy and terms page.
- Add consent management and test ads on test devices.
- Verify the current Capacitor, Ionic, Angular and AdMob plugin compatibility before store submission.
- Test on real Android and iOS devices.
