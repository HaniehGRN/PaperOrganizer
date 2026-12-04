import { paperFields, type PaperDetails, type PaperField } from '../../../shared/paperDetails';
import { localAddedDay } from '../../paperDisplay';
import { sanitizeRichText } from '../../components/richText';

export type ReportColumn = { id: string; label: string; field?: PaperField };

export const reportColumns = (Object.entries(paperFields) as [PaperField, string][])
  .map(([field, label]): ReportColumn => ({ id: field, field, label }));

export function customReportColumns(papers: PaperDetails[]): ReportColumn[] {
  const names = new Map<string, string>();
  for (const paper of papers) {
    for (const { name } of paper.customFields) names.set(name.toLowerCase(), name);
  }
  return [...names].sort(([, first], [, second]) => first.localeCompare(second))
    .map(([key, label]) => ({ id: `custom:${key}`, label }));
}

export function reportCell(paper: PaperDetails, column: ReportColumn) {
  if (!column.field) return paper.customFields.find(({ name }) => `custom:${name.toLowerCase()}` === column.id)?.content ?? '';
  const value = paper.values[column.field];
  if (!value) return '';
  if (Array.isArray(value)) return value.join(', ');
  if (column.field === 'addedAt') return localAddedDay(value);
  if (['summary', 'abstract', 'scope', 'keyClaims', 'limitations', 'futureWork', 'interestingToMe', 'generalNotes'].includes(column.field)) {
    const html = sanitizeRichText(value).replace(/<br\s*\/?\s*>|<\/(?:p|li)>/gi, '\n');
    return new DOMParser().parseFromString(html, 'text/html').body.textContent?.trim() ?? '';
  }
  return value;
}

function csvCell(value: string) {
  // Prevent spreadsheet apps from interpreting article text as a formula.
  const safe = /^\s*[=+\-@]|^[\t\r\n]/.test(value) ? `'${value}` : value;
  return `"${safe.replaceAll('"', '""')}"`;
}

export function downloadPaperReport(columns: ReportColumn[], rows: string[][]) {
  const csv = [columns.map(({ label }) => label), ...rows].map(row => row.map(csvCell).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'paper-organizer-report.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
