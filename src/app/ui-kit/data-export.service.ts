import { Injectable } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class DataExportService {
  downloadSpreadsheet(): void {
    const rows = [
      ['Metric', 'Value'],
      ['Files in library', '128'],
      ['Storage used', '4.8 GB'],
      ['Weekly activity', '72'],
      ['Mon activity', '44'],
      ['Tue activity', '68'],
      ['Wed activity', '51'],
      ['Thu activity', '86'],
      ['Fri activity', '62'],
      ['Sat activity', '94'],
      ['Sun activity', '73']
    ];
    const csv = `\uFEFF${rows.map(row => row.map(value => `"${value.replace(/"/g, '""')}"`).join(',')).join('\r\n')}`;
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'clipvault-data.csv';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
