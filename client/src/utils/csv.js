import { toDateInputValue } from './format';

const COLUMNS = [
  'company', 'role', 'date', 'round', 'status', 'result', 'rating',
  'wentWell', 'wentWrong', 'questionsICouldntAnswer', 'keyLearning',
  'whatToImprove', 'topicsToPrepare', 'additionalNotes',
];

// Spreadsheet apps run cells starting with these as formulas.
const FORMULA_START = /^[=+\-@\t\r]/;

export function escapeCsvValue(value) {
  let str = value === null || value === undefined ? '' : String(value);
  if (FORMULA_START.test(str)) str = `'${str}`;
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function interviewsToCsv(interviews) {
  const header = COLUMNS.join(',');
  const rows = interviews.map((interview) =>
    COLUMNS.map((col) => escapeCsvValue(col === 'date' ? toDateInputValue(interview.date) : interview[col])).join(',')
  );
  // \r\n and a byte-order mark so Excel opens UTF-8 text correctly.
  return `\uFEFF${[header, ...rows].join('\r\n')}`;
}

export function downloadFile(filename, content, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

export function downloadCsv(filename, csvContent) {
  downloadFile(filename, csvContent, 'text/csv;charset=utf-8;');
}
