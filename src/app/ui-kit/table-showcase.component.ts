import { Component, Input, OnChanges, SimpleChanges } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IonIcon } from '@ionic/angular/standalone';
import { registerUiKitIcons } from './register-ui-kit-icons';

type ApplicantStatus = 'New' | 'Review' | 'Interview' | 'Shortlisted';
type ApplicantSortKey = 'name' | 'role' | 'applied';

interface Applicant {
  name: string;
  email: string;
  role: string;
  applied: string;
  status: ApplicantStatus;
}

@Component({
  selector: 'app-table-showcase',
  standalone: true,
  imports: [FormsModule, IonIcon],
  template: `
    <article class="surface-card table-card">
      <div class="table-title-row">
        <div class="panel-heading">
          <div class="panel-heading-icon table-icon"><ion-icon name="people-outline"></ion-icon></div>
          <div><h2>Applicants</h2><p>Searchable, sortable sample data</p></div>
        </div>
        <span class="table-count">{{ filteredRows.length }} results</span>
      </div>
      <div class="table-toolbar">
        <label class="table-search"><ion-icon name="search-outline"></ion-icon><input [(ngModel)]="searchTerm" (ngModelChange)="currentPage = 1" aria-label="Search applicants" placeholder="Search name, email or role"></label>
        <label class="select-filter"><ion-icon name="funnel-outline"></ion-icon>
          <select [(ngModel)]="statusFilter" (ngModelChange)="currentPage = 1" aria-label="Filter by status">
            <option>All statuses</option><option>New</option><option>Review</option><option>Interview</option><option>Shortlisted</option>
          </select>
        </label>
        <button class="action-button export-table" type="button" (click)="exportCsv()"><ion-icon name="download-outline"></ion-icon> Export CSV</button>
      </div>
      <div class="table-scroll">
        <table>
          <thead><tr>
            <th><button type="button" (click)="sort('name')">Applicant <span>{{ sortIndicator('name') }}</span></button></th>
            <th><button type="button" (click)="sort('role')">Position <span>{{ sortIndicator('role') }}</span></button></th>
            <th><button type="button" (click)="sort('applied')">Applied <span>{{ sortIndicator('applied') }}</span></button></th>
            <th>Status</th><th aria-label="Row actions"></th>
          </tr></thead>
          <tbody>
            @for (row of pageRows; track row.email) {
              <tr>
                <td><div class="applicant-cell"><span class="applicant-avatar">{{ initials(row.name) }}</span><span><b>{{ row.name }}</b><small>{{ row.email }}</small></span></div></td>
                <td>{{ row.role }}</td><td>{{ row.applied }}</td>
                <td><span class="status-chip" [class]="'status-chip status-' + row.status.toLowerCase()">{{ row.status }}</span></td>
                <td><button class="row-action" type="button" (click)="openApplicant(row)" [attr.aria-label]="'View ' + row.name">View</button></td>
              </tr>
            } @empty {
              <tr><td class="empty-table" colspan="5">No applicants match this search.</td></tr>
            }
          </tbody>
        </table>
      </div>
      <footer class="table-footer">
        <span>Sample rows · local demo only</span>
        <div><button type="button" [disabled]="currentPage <= 1" (click)="currentPage = currentPage - 1" aria-label="Previous page"><ion-icon name="chevron-back-outline"></ion-icon></button><span>Page {{ currentPage }} of {{ pageCount }}</span><button type="button" [disabled]="currentPage >= pageCount" (click)="currentPage = currentPage + 1" aria-label="Next page"><ion-icon name="chevron-forward-outline"></ion-icon></button></div>
      </footer>
    </article>
    @if (selectedApplicant; as applicant) {
      <div class="dialog-scrim" (click)="closeApplicant()">
        <section class="applicant-dialog" role="dialog" aria-modal="true" [attr.aria-label]="'Applicant details for ' + applicant.name" (click)="$event.stopPropagation()">
          <div class="dialog-heading"><div><span class="eyebrow-label">SAMPLE RECORD</span><h2>{{ applicant.name }}</h2></div><button class="dialog-close" type="button" (click)="closeApplicant()" aria-label="Close applicant details">×</button></div>
          <dl><div><dt>Email</dt><dd>{{ applicant.email }}</dd></div><div><dt>Position</dt><dd>{{ applicant.role }}</dd></div><div><dt>Applied</dt><dd>{{ applicant.applied }}</dd></div><div><dt>Status</dt><dd>{{ applicant.status }}</dd></div></dl>
          <p>These applicant details are sample UI data and are not connected to a hiring system.</p>
        </section>
      </div>
    }
  `
})
export class TableShowcaseComponent implements OnChanges {
  @Input() voiceSearchTerm = '';
  @Input() voiceSearchRequest = 0;
  @Input() openVoiceSearchMatch = false;
  @Input() voiceAction = '';
  @Input() voiceActionRequest = 0;
  readonly pageSize = 5;
  readonly rows: Applicant[] = [
    { name: 'Avery Chen', email: 'avery.chen@example.com', role: 'Product designer', applied: 'Dec 18, 2026', status: 'Interview' },
    { name: 'Rohan Patel', email: 'rohan.patel@example.com', role: 'Frontend engineer', applied: 'Dec 17, 2026', status: 'Review' },
    { name: 'Mila Santos', email: 'mila.santos@example.com', role: 'Product manager', applied: 'Dec 16, 2026', status: 'Shortlisted' },
    { name: 'Noah Williams', email: 'noah.williams@example.com', role: 'Frontend engineer', applied: 'Dec 14, 2026', status: 'New' },
    { name: 'Samira Khan', email: 'samira.khan@example.com', role: 'Product designer', applied: 'Dec 12, 2026', status: 'Review' },
    { name: 'Ethan Brooks', email: 'ethan.brooks@example.com', role: 'Product manager', applied: 'Dec 10, 2026', status: 'New' },
    { name: 'Priya Iyer', email: 'priya.iyer@example.com', role: 'Frontend engineer', applied: 'Dec 08, 2026', status: 'Interview' }
  ];
  searchTerm = '';
  statusFilter = 'All statuses';
  currentPage = 1;
  sortKey: ApplicantSortKey = 'applied';
  sortAscending = false;
  selectedApplicant: Applicant | null = null;

  constructor() {
    registerUiKitIcons();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['voiceSearchRequest']?.currentValue > 0) {
      this.searchTerm = this.voiceSearchTerm;
      this.currentPage = 1;
      this.selectedApplicant = null;
      if (this.openVoiceSearchMatch) {
        const query = this.voiceSearchTerm.trim().toLowerCase();
        const applicant = this.rows.find((row) => row.name.toLowerCase().includes(query));
        if (applicant) this.openApplicant(applicant);
      }
    }

    if (changes['voiceActionRequest']?.currentValue > 0) {
      this.runVoiceAction(this.voiceAction);
    }
  }

  private runVoiceAction(action: string): void {
    if (action === 'export') this.exportCsv();
    else if (action === 'sort-name') this.sort('name');
    else if (action === 'sort-role') this.sort('role');
    else if (action === 'next-page') this.currentPage = Math.min(this.pageCount, this.currentPage + 1);
    else if (action === 'previous-page') this.currentPage = Math.max(1, this.currentPage - 1);
    else if (action === 'close-record') this.closeApplicant();
  }

  get filteredRows(): Applicant[] {
    const query = this.searchTerm.trim().toLowerCase();
    return this.rows
      .filter((row) => this.statusFilter === 'All statuses' || row.status === this.statusFilter)
      .filter((row) => !query || `${row.name} ${row.email} ${row.role}`.toLowerCase().includes(query))
      .sort((left, right) => {
        const comparison = left[this.sortKey].localeCompare(right[this.sortKey]);
        return this.sortAscending ? comparison : -comparison;
      });
  }

  get pageCount(): number {
    return Math.max(1, Math.ceil(this.filteredRows.length / this.pageSize));
  }

  get pageRows(): Applicant[] {
    const start = (this.currentPage - 1) * this.pageSize;
    return this.filteredRows.slice(start, start + this.pageSize);
  }

  sort(key: ApplicantSortKey): void {
    if (this.sortKey === key) this.sortAscending = !this.sortAscending;
    else {
      this.sortKey = key;
      this.sortAscending = true;
    }
  }

  sortIndicator(key: ApplicantSortKey): string {
    return this.sortKey === key ? (this.sortAscending ? '↑' : '↓') : '↕';
  }

  initials(name: string): string {
    return name.split(' ').map((part) => part.charAt(0)).join('');
  }

  openApplicant(applicant: Applicant): void {
    this.selectedApplicant = applicant;
  }

  closeApplicant(): void {
    this.selectedApplicant = null;
  }

  exportCsv(): void {
    const header = ['Name', 'Email', 'Position', 'Applied', 'Status'];
    const values = this.filteredRows.map((row) => [row.name, row.email, row.role, row.applied, row.status]);
    const csv = [header, ...values].map((line) => line.map((value) => `"${value.replace(/"/g, '""')}"`).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'sample-applicants.csv';
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
