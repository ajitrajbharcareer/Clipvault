import { Component, Input, OnChanges, OnInit, SimpleChanges } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { IonIcon } from '@ionic/angular/standalone';
import type { User } from '@capacitor-firebase/authentication';
import { GoogleAuthService } from '../services/google-auth.service';
import { registerUiKitIcons } from './register-ui-kit-icons';

@Component({
  selector: 'app-form-showcase',
  standalone: true,
  imports: [FormsModule, IonIcon],
  template: `
    <article class="surface-card google-auth-card">
      <div class="panel-heading">
        <div class="panel-heading-icon google-auth-icon"><ion-icon name="logo-google"></ion-icon></div>
        <div><h2>Continue with Google</h2><p>Google sign-in · limited Drive upload access</p></div>
      </div>
      @if (googleUser; as user) {
        <div class="google-profile">
          <span class="google-avatar">
            @if (googlePhotoUrl; as photoUrl) {
              <img [src]="photoUrl" alt="" (error)="profileImageFailed = true">
            } @else {
              {{ user.displayName?.charAt(0) || user.email?.charAt(0) || 'G' }}
            }
          </span>
          <span class="google-profile-copy"><b>{{ user.displayName || 'Google account' }}</b><small>{{ user.email || 'Signed in with Google' }}</small></span>
          <button class="action-button quiet-action" type="button" [disabled]="authBusy" (click)="signOut()">Sign out</button>
        </div>
      } @else {
        <button class="google-signin-button" type="button" [disabled]="authBusy || (!googleAuth.isNative && !googleAuth.isWebConfigured)" (click)="signIn()">
          <ion-icon name="logo-google"></ion-icon>{{ authBusy ? 'Connecting…' : 'Continue with Google' }}
        </button>
      }
      @if (!googleAuth.isNative && !googleAuth.isWebConfigured) {
        <p class="google-auth-notice" role="status">Browser popup sign-in needs the Firebase Web app values in <code>src/app/services/firebase-config.ts</code>. Android sign-in uses the attached Firebase Android configuration.</p>
      }
      @if (authMessage) { <p class="google-auth-message" [class.auth-error]="authError" role="status">{{ authMessage }}</p> }
    </article>

    <div class="form-showcase-grid">
      <article class="surface-card form-card">
        <div class="panel-heading">
          <div class="panel-heading-icon form-icon"><ion-icon name="briefcase-outline"></ion-icon></div>
          <div><h2>Apply for a role</h2><p>Validated job application form</p></div>
          <span class="form-step">01 / 02</span>
        </div>
        <form #jobForm="ngForm" (ngSubmit)="submitJob(jobForm)">
          <div class="form-grid">
            <label class="field"><span>Full name</span><input name="fullName" [(ngModel)]="job.fullName" required minlength="2" placeholder="Jordan Lee"></label>
            <label class="field"><span>Email address</span><input name="email" [(ngModel)]="job.email" type="email" required email placeholder="jordan@example.com"></label>
            <label class="field"><span>Position</span>
              <select name="role" [(ngModel)]="job.role" required>
                <option value="" disabled>Select a position</option>
                <option>Product designer</option><option>Frontend engineer</option><option>Product manager</option>
              </select>
            </label>
            <label class="field"><span>Experience</span>
              <select name="experience" [(ngModel)]="job.experience" required>
                <option value="" disabled>Select experience</option><option>0–2 years</option><option>3–5 years</option><option>6+ years</option>
              </select>
            </label>
            <label class="field field-full"><span>Why are you a good fit?</span><textarea name="message" [(ngModel)]="job.message" required minlength="12" rows="4" placeholder="Tell us what you would bring to the team…"></textarea></label>
            <label class="field field-full"><span>Resume (optional)</span><input type="file" accept=".pdf,.doc,.docx" (change)="selectResume($event)"><small>{{ resumeName || 'Choose a PDF or Word document' }} · Demo only; file stays on this device</small></label>
          </div>
          <div class="form-submit-row">
            <button class="action-button primary-action" type="submit" [disabled]="jobForm.invalid"><ion-icon name="send-outline"></ion-icon> Submit application</button>
            @if (jobStatus) { <p class="form-feedback" role="status">{{ jobStatus }}</p> }
          </div>
        </form>
      </article>

      <article class="surface-card form-card contact-card">
        <div class="panel-heading">
          <div class="panel-heading-icon contact-icon"><ion-icon name="mail-outline"></ion-icon></div>
          <div><h2>Send a request</h2><p>Contact and support form pattern</p></div>
        </div>
        <form #requestForm="ngForm" (ngSubmit)="submitRequest(requestForm)">
          <label class="field"><span>Work email</span><input name="requestEmail" [(ngModel)]="request.email" type="email" required email placeholder="you@company.com"></label>
          <label class="field"><span>What do you need?</span>
            <select name="requestType" [(ngModel)]="request.type" required>
              <option value="" disabled>Choose a request type</option><option>Product question</option><option>Partnership</option><option>Technical support</option>
            </select>
          </label>
          <label class="field"><span>Message</span><textarea name="requestMessage" [(ngModel)]="request.message" required minlength="8" rows="5" placeholder="How can we help?"></textarea></label>
          <div class="form-submit-row">
            <button class="action-button dark-action" type="submit" [disabled]="requestForm.invalid">Send request <ion-icon name="arrow-forward-outline"></ion-icon></button>
            @if (requestStatus) { <p class="form-feedback" role="status">{{ requestStatus }}</p> }
          </div>
        </form>
      </article>
    </div>
    <p class="demo-disclaimer"><ion-icon name="information-circle-outline"></ion-icon> Submissions demonstrate client-side validation only. No application or request is sent to a server.</p>
  `
})
export class FormShowcaseComponent implements OnChanges, OnInit {
  @Input() voiceAuthAction = '';
  @Input() voiceAuthRequest = 0;
  job = { fullName: '', email: '', role: '', experience: '', message: '' };
  request = { email: '', type: '', message: '' };
  googleUser: User | null = null;
  authBusy = false;
  authError = false;
  authMessage = '';
  profileImageFailed = false;
  resumeName = '';
  jobStatus = '';
  requestStatus = '';
  private initialized = false;
  private pendingVoiceAuthAction = false;

  get googlePhotoUrl(): string | null {
    if (this.profileImageFailed) return null;
    const googleProfile = this.googleUser?.providerData.find(profile => profile.providerId === 'google.com');
    return googleProfile?.photoUrl ?? this.googleUser?.photoUrl ?? null;
  }

  constructor(readonly googleAuth: GoogleAuthService) {
    registerUiKitIcons();
  }

  ngOnInit(): void {
    void this.initializeGoogleSession();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['voiceAuthRequest']?.currentValue > 0) {
      if (this.initialized) void this.runVoiceAuthAction();
      else this.pendingVoiceAuthAction = true;
    }
  }

  private async initializeGoogleSession(): Promise<void> {
    await this.restoreGoogleSession();
    this.initialized = true;
    if (this.pendingVoiceAuthAction) {
      this.pendingVoiceAuthAction = false;
      await this.runVoiceAuthAction();
    }
  }

  private async runVoiceAuthAction(): Promise<void> {
    if (this.voiceAuthAction === 'sign-in') await this.signIn();
    else if (this.voiceAuthAction === 'sign-out') await this.signOut();
  }

  async signIn(): Promise<void> {
    this.authBusy = true;
    this.authError = false;
    this.authMessage = '';
    try {
      this.googleUser = await this.googleAuth.signIn();
      this.profileImageFailed = false;
      this.authMessage = 'You are signed in with Google.';
    } catch (error) {
      this.authError = true;
      this.authMessage = this.getAuthErrorMessage(error);
    } finally {
      this.authBusy = false;
    }
  }

  async signOut(): Promise<void> {
    this.authBusy = true;
    this.authError = false;
    this.authMessage = '';
    try {
      await this.googleAuth.signOut();
      this.googleUser = null;
      this.profileImageFailed = false;
      this.authMessage = 'You have signed out.';
    } catch (error) {
      this.authError = true;
      this.authMessage = this.getAuthErrorMessage(error);
    } finally {
      this.authBusy = false;
    }
  }

  private async restoreGoogleSession(): Promise<void> {
    if (!this.googleAuth.isNative && !this.googleAuth.isWebConfigured) return;
    try {
      this.googleUser = await this.googleAuth.getCurrentUser();
      this.profileImageFailed = false;
    } catch (error) {
      this.authError = true;
      this.authMessage = this.getAuthErrorMessage(error);
    }
  }

  private getAuthErrorMessage(error: unknown): string {
    const message = error instanceof Error ? error.message : String(error);
    if (message.includes('popup-closed-by-user')) return 'Google sign-in was cancelled.';
    if (message === '10' || message.includes('DEVELOPER_ERROR')) {
      return "Google sign-in setup is incomplete. Register this app's signing SHA-1 in Firebase and use a refreshed google-services.json containing a Web OAuth client.";
    }
    return `Google sign-in failed: ${message}`;
  }

  selectResume(event: Event): void {
    const file = (event.currentTarget as HTMLInputElement).files?.[0];
    this.resumeName = file?.name ?? '';
  }

  submitJob(form: NgForm): void {
    if (form.invalid) return;
    this.jobStatus = 'Application form validated. Nothing was sent or uploaded.';
  }

  submitRequest(form: NgForm): void {
    if (form.invalid) return;
    this.requestStatus = 'Request form validated. Nothing was sent to a server.';
  }
}
