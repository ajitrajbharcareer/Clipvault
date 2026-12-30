import { Injectable } from '@angular/core';
import { Capacitor } from '@capacitor/core';
import { CommunityDevice } from '@capacitor-community/device';

export interface DeviceStorageSnapshot {
  totalBytes: number;
  freeBytes: number;
  usedBytes: number;
}

@Injectable({ providedIn: 'root' })
export class DeviceStorageService {
  async getSnapshot(): Promise<DeviceStorageSnapshot> {
    if (!Capacitor.isNativePlatform()) {
      throw new Error('Real device storage is available in the Android or iOS app, not in a browser preview.');
    }

    const info = await CommunityDevice.getInfo();
    const totalBytes = info.realDiskTotal;
    const freeBytes = info.realDiskFree;
    if (
      typeof totalBytes !== 'number' ||
      typeof freeBytes !== 'number' ||
      !Number.isFinite(totalBytes) ||
      !Number.isFinite(freeBytes) ||
      totalBytes <= 0 ||
      freeBytes < 0
    ) {
      throw new Error('The operating system did not return valid storage details.');
    }

    const boundedFreeBytes = Math.min(freeBytes, totalBytes);
    return {
      totalBytes,
      freeBytes: boundedFreeBytes,
      usedBytes: totalBytes - boundedFreeBytes
    };
  }
}
