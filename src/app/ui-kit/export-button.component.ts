import { Component, Input } from '@angular/core';
import { IonIcon } from '@ionic/angular/standalone';
import { DataExportService } from './data-export.service';
import { registerUiKitIcons } from './register-ui-kit-icons';

@Component({
  selector: 'app-export-button',
  standalone: true,
  imports: [IonIcon],
  template: `
    <button class="button" [class.button-primary]="variant === 'primary'" [class.button-quiet]="variant === 'quiet'" [class.export-button]="compact" type="button" (click)="export()">
      <ion-icon name="arrow-down-outline"></ion-icon> {{ label }}
    </button>
  `
})
export class ExportButtonComponent {
  @Input() label = 'Export sample data';
  @Input() variant: 'primary' | 'quiet' = 'quiet';
  @Input() compact = false;

  constructor(private readonly dataExport: DataExportService) {
    registerUiKitIcons();
  }

  export(): void {
    this.dataExport.downloadSpreadsheet();
  }
}
