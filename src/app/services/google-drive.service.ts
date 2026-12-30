import { Injectable } from '@angular/core';
import { GoogleAuthService } from './google-auth.service';

interface DriveFile {
  id: string;
  webViewLink?: string;
}

@Injectable({ providedIn: 'root' })
export class GoogleDriveService {
  constructor(private readonly googleAuth: GoogleAuthService) {}

  async uploadPhoto(source: string, fileName: string): Promise<string> {
    const imageResponse = await fetch(source);
    if (!imageResponse.ok) {
      throw new Error(`Could not read the selected photo (${imageResponse.status}).`);
    }

    const image = await imageResponse.blob();
    return this.uploadFile(image, fileName);
  }

  async uploadFile(media: Blob, fileName: string): Promise<string> {
    const accessToken = await this.googleAuth.requestDriveAccessToken();
    const mimeType = media.type || 'application/octet-stream';
    const boundary = `clipvault_${crypto.randomUUID()}`;
    const metadata = JSON.stringify({ name: fileName, mimeType });
    const body = new Blob([
      `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metadata}\r\n`,
      `--${boundary}\r\nContent-Type: ${mimeType}\r\n\r\n`,
      media,
      `\r\n--${boundary}--`
    ]);

    const response = await fetch(
      'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,webViewLink',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': `multipart/related; boundary=${boundary}`
        },
        body
      }
    );
    if (!response.ok) {
      const details = await response.text();
      throw new Error(`Google Drive upload failed (${response.status}): ${details || response.statusText}`);
    }

    const driveFile = await response.json() as DriveFile;
    if (!driveFile.id) throw new Error('Google Drive uploaded the file but returned no file ID.');
    return driveFile.webViewLink || `https://drive.google.com/open?id=${encodeURIComponent(driveFile.id)}`;
  }
}
