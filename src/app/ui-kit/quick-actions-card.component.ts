import { Component, EventEmitter, Output } from '@angular/core';
import { IonIcon } from '@ionic/angular/standalone';
import { DataExportService } from './data-export.service';
import { registerUiKitIcons } from './register-ui-kit-icons';

@Component({
  selector: 'app-quick-actions-card',
  standalone: true,
  imports: [IonIcon],
  template: `
    <article class="glass-panel quick-card">
      <div class="card-heading"><span class="card-icon peach"><ion-icon name="sparkles-outline"></ion-icon></span><span><b>Quick actions</b><small>Common tasks, one tap away</small></span></div>
      <button class="quick-action" type="button" (click)="navigateToSection.emit('files')"><span class="quick-action-icon purple"><ion-icon name="cloud-upload-outline"></ion-icon></span><span><b>Upload a file</b><small>Add from your device</small></span><span class="quick-chevron">›</span></button>
      <button class="quick-action" type="button" (click)="navigateToSection.emit('files')"><span class="quick-action-icon mint"><ion-icon name="camera-outline"></ion-icon></span><span><b>Take a photo</b><small>Jump to photo capture</small></span><span class="quick-chevron">›</span></button>
      <button class="quick-action" type="button" (click)="exportData()"><span class="quick-action-icon blue"><ion-icon name="arrow-down-outline"></ion-icon></span><span><b>Export a report</b><small>Download sample data</small></span><span class="quick-chevron">›</span></button>
    </article>
  `
})
export class QuickActionsCardComponent {
  @Output() readonly navigateToSection = new EventEmitter<string>();

  constructor(private readonly dataExport: DataExportService) {
    registerUiKitIcons();
  }

  exportData(): void {
    this.dataExport.downloadSpreadsheet();
  }
}
