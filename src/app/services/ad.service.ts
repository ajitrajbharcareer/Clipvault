import { Injectable } from '@angular/core';
import { Capacitor } from '@capacitor/core';
import {
  AdMob,
  AdMobRewardItem,
  AdOptions,
  BannerAdOptions,
  BannerAdPosition,
  BannerAdSize
} from '@capacitor-community/admob';

@Injectable({ providedIn: 'root' })
export class AdService {
  readonly isNative = Capacitor.isNativePlatform();
  private initialization: Promise<void> | null = null;
  private readonly testIds = Capacitor.getPlatform() === 'ios'
    ? {
        banner: 'ca-app-pub-3940256099942544/2934735716',
        interstitial: 'ca-app-pub-3940256099942544/4411468910',
        rewarded: 'ca-app-pub-3940256099942544/1712485313',
        rewardedInterstitial: 'ca-app-pub-3940256099942544/6978759866'
      }
    : {
        banner: 'ca-app-pub-3940256099942544/6300978111',
        interstitial: 'ca-app-pub-3940256099942544/1033173712',
        rewarded: 'ca-app-pub-3940256099942544/5224354917',
        rewardedInterstitial: 'ca-app-pub-3940256099942544/5354046379'
      };

  async initialize(): Promise<void> {
    if (!this.isNative) return;
    this.initialization ??= AdMob.initialize().catch((error: unknown) => {
      this.initialization = null;
      throw error;
    });
    await this.initialization;
  }

  async showBanner(): Promise<void> {
    if (!this.isNative) return;
    const options: BannerAdOptions = {
      adId: this.testIds.banner,
      adSize: BannerAdSize.BANNER,
      position: BannerAdPosition.BOTTOM_CENTER,
      margin: 0,
      isTesting: true
    };
    await AdMob.showBanner(options);
  }

  async hideBanner(): Promise<void> {
    if (this.isNative) await AdMob.hideBanner();
  }

  async showInterstitial(): Promise<void> {
    if (!this.isNative) throw new Error('Interstitial test ads require the Android or iOS app.');
    const options: AdOptions = {
      adId: this.testIds.interstitial,
      isTesting: true
    };
    await AdMob.prepareInterstitial(options);
    await AdMob.showInterstitial();
  }

  async showRewarded(): Promise<AdMobRewardItem> {
    if (!this.isNative) throw new Error('Rewarded test ads require the Android or iOS app.');
    await AdMob.prepareRewardVideoAd({ adId: this.testIds.rewarded, isTesting: true });
    return AdMob.showRewardVideoAd();
  }

  async showRewardedInterstitial(): Promise<AdMobRewardItem> {
    if (!this.isNative) throw new Error('Rewarded interstitial test ads require the Android or iOS app.');
    await AdMob.prepareRewardInterstitialAd({ adId: this.testIds.rewardedInterstitial, isTesting: true });
    return AdMob.showRewardInterstitialAd();
  }
}
