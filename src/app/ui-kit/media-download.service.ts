import { Injectable } from '@angular/core';
import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

@Injectable({ providedIn: 'root' })
export class MediaDownloadService {
  async download(source: string | Blob, fileName: string): Promise<void> {
    const sanitizedName = fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
    const safeFileName = sanitizedName && !/^\.+$/.test(sanitizedName) ? sanitizedName : 'media-download';
    const extensionIndex = safeFileName.lastIndexOf('.');
    const uniqueFileName = extensionIndex > 0
      ? `${safeFileName.slice(0, extensionIndex)}-${Date.now()}${safeFileName.slice(extensionIndex)}`
      : `${safeFileName}-${Date.now()}`;

    if (!Capacitor.isNativePlatform()) {
      const url = source instanceof Blob ? URL.createObjectURL(source) : source;
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = uniqueFileName;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      if (source instanceof Blob) window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      return;
    }

    const isLocalFile = typeof source === 'string' && (source.startsWith('file://') || source.startsWith('/'));
    const savedFile = isLocalFile
      ? await Filesystem.copy({ from: source, to: uniqueFileName, toDirectory: Directory.Cache })
      : await Filesystem.writeFile({
          path: uniqueFileName,
          data: await this.readAsBase64(source),
          directory: Directory.Cache,
          recursive: true
        });

    await Share.share({
      title: uniqueFileName,
      text: 'Choose where to save or share this file.',
      files: [savedFile.uri],
      dialogTitle: 'Save media'
    });
  }

  private async readAsBase64(source: string | Blob): Promise<string> {
    if (typeof source === 'string') {
      const response = await fetch(source);
      if (!response.ok) throw new Error(`Could not read the media file (${response.status}).`);
      source = await response.blob();
    }

    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(reader.error ?? new Error('Could not read the media file.'));
      reader.onload = () => {
        if (typeof reader.result !== 'string') {
          reject(new Error('Could not encode the media file.'));
          return;
        }
        resolve(reader.result);
      };
      reader.readAsDataURL(source);
    });

    const separator = dataUrl.indexOf(',');
    if (separator < 0) throw new Error('Could not encode the media file.');
    return dataUrl.slice(separator + 1);
  }
}
