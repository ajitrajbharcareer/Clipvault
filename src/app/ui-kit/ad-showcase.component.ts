import { Component, OnDestroy, OnInit } from '@angular/core';
import { Capacitor } from '@capacitor/core';
import { IonIcon } from '@ionic/angular/standalone';
import { AdService } from '../services/ad.service';
import { registerUiKitIcons } from './register-ui-kit-icons';

type AdFormat = 'interstitial' | 'rewarded' | 'rewardedInterstitial';

@Component({
  selector: 'app-ad-showcase',
  standalone: true,
  imports: [IonIcon],
  template: `
    <div class="ad-showcase-grid">
      <article class="surface-card ad-format-card ad-banner-card">
        <div class="panel-heading">
          <div class="panel-heading-icon ad-icon"><ion-icon name="megaphone-outline"></ion-icon></div>
          <div><h2>Banner</h2><p>Persistent, adaptive placement</p></div>
          <span class="ad-format-tag">BANNER</span>
        </div>
        <div class="ad-banner-preview">
          <span class="ad-preview-mark">CV</span>
          <span><b>Make room for good ideas.</b><small>Sample banner creative · test placement</small></span>
          <span class="ad-preview-cta">Preview</span>
          <small class="ad-label">Ad</small>
        </div>
        <p class="ad-card-note">{{ bannerStatus }}</p>
        <div class="ad-card-footer"><span>Google test unit</span><span>{{ isNative ? 'Native banner shown at screen bottom' : 'Preview only in browser' }}</span></div>
      </article>

      <article class="surface-card ad-format-card">
        <div class="panel-heading">
          <div class="panel-heading-icon interstitial-icon"><ion-icon name="expand-outline"></ion-icon></div>
          <div><h2>Interstitial</h2><p>Full-screen transition ad</p></div>
          <span class="ad-format-tag">FULL SCREEN</span>
        </div>
        <div class="ad-visual interstitial-visual"><span class="ad-visual-orb"></span><b>Pause between moments.</b><small>A full-screen test placement</small></div>
        <button class="action-button dark-action ad-action" type="button" [disabled]="busy !== null" (click)="showAd('interstitial')">
          {{ busy === 'interstitial' ? 'Loading test ad…' : 'Show test interstitial' }} <ion-icon name="arrow-forward-outline"></ion-icon>
        </button>
      </article>

      <article class="surface-card ad-format-card">
        <div class="panel-heading">
          <div class="panel-heading-icon reward-icon"><ion-icon name="gift-outline"></ion-icon></div>
          <div><h2>Rewarded</h2><p>Opt-in video with a reward result</p></div>
          <span class="ad-format-tag">OPT-IN</span>
        </div>
        <div class="ad-visual rewarded-visual"><span class="reward-token"><ion-icon name="gift-outline"></ion-icon></span><b>Watch. Earn. Continue.</b><small>Reward returned by the test SDK</small></div>
        <button class="action-button primary-action ad-action" type="button" [disabled]="busy !== null" (click)="showAd('rewarded')">
          {{ busy === 'rewarded' ? 'Preparing reward…' : 'Watch test rewarded ad' }} <ion-icon name="play-outline"></ion-icon>
        </button>
      </article>

      <article class="surface-card ad-format-card">
        <div class="panel-heading">
          <div class="panel-heading-icon reward-interstitial-icon"><ion-icon name="sparkles-outline"></ion-icon></div>
          <div><h2>Rewarded interstitial</h2><p>Rewarded ad at a natural break</p></div>
          <span class="ad-format-tag">REWARDED</span>
        </div>
        <div class="ad-visual rewarded-interstitial-visual"><span class="ad-visual-orb"></span><b>One break. One bonus.</b><small>Full-screen test placement</small></div>
        <button class="action-button dark-action ad-action" type="button" [disabled]="busy !== null" (click)="showAd('rewardedInterstitial')">
          {{ busy === 'rewardedInterstitial' ? 'Preparing reward…' : 'Show rewarded interstitial' }} <ion-icon name="arrow-forward-outline"></ion-icon>
        </button>
      </article>
    </div>
    @if (status) { <p class="ad-feedback" [class.ad-feedback-error]="hasError" role="status">{{ status }}</p> }
    <aside class="ad-compliance-note"><ion-icon name="shield-checkmark-outline"></ion-icon><span><b>Test ads only.</b> These sample unit IDs are safe for development. Replace them only after setting up your own AdMob app, consent flow, and privacy disclosures.</span></aside>
  `
})
export class AdShowcaseComponent implements OnInit, OnDestroy {
  readonly isNative = Capacitor.isNativePlatform();
  bannerStatus = 'Native test banner is shown while this tab is open.';
  status = '';
  hasError = false;
  busy: AdFormat | null = null;
  private bannerVisible = false;

  constructor(private readonly ads: AdService) {
    registerUiKitIcons();
  }

  async ngOnInit(): Promise<void> {
    if (!this.isNative) {
      this.bannerStatus = 'The banner is a visual preview here; native AdMob ads run in Android or iOS.';
      return;
    }

    try {
      await this.ads.initialize();
      await this.ads.showBanner();
      this.bannerVisible = true;
    } catch (error) {
      this.bannerStatus = `Could not load the test banner: ${this.errorMessage(error)}`;
    }
  }

  ngOnDestroy(): void {
    if (this.bannerVisible) {
      void this.ads.hideBanner().catch((error: unknown) => {
        console.warn('Could not hide the AdMob test banner:', error);
      });
    }
  }

  async showAd(format: AdFormat): Promise<void> {
    this.busy = format;
    this.hasError = false;
    this.status = '';
    try {
      if (!this.isNative) throw new Error('Run the Android or iOS app to load Google test ads. The browser card is a preview.');
      await this.ads.initialize();
      if (format === 'interstitial') {
        await this.ads.showInterstitial();
        this.status = 'Test interstitial closed.';
      } else {
        const reward = format === 'rewarded'
          ? await this.ads.showRewarded()
          : await this.ads.showRewardedInterstitial();
        this.status = reward.amount > 0
          ? `Test reward returned: ${reward.amount} ${reward.type}.`
          : 'No reward was returned. The test video may have been closed before completion.';
      }
    } catch (error) {
      this.hasError = true;
      this.status = `Could not show the test ad: ${this.errorMessage(error)}`;
    } finally {
      this.busy = null;
    }
  }

  private errorMessage(error: unknown): string {
    return error instanceof Error ? error.message : 'Unknown AdMob error.';
  }
}
