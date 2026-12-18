import { describe, expect, it } from 'vitest';
import { escapeCsvValue, interviewsToCsv } from './csv';

describe('escapeCsvValue', () => {
  it('quotes commas, quotes and newlines', () => {
    expect(escapeCsvValue('plain')).toBe('plain');
    expect(escapeCsvValue('a, b')).toBe('"a, b"');
    expect(escapeCsvValue('say "hi"')).toBe('"say ""hi"""');
    expect(escapeCsvValue('line\nbreak')).toBe('"line\nbreak"');
    expect(escapeCsvValue(null)).toBe('');
    expect(escapeCsvValue(7.5)).toBe('7.5');
  });

  it('neutralises spreadsheet formulas', () => {
    expect(escapeCsvValue('=HYPERLINK("http://x")')).toBe(`"'=HYPERLINK(""http://x"")"`);
    expect(escapeCsvValue('+1')).toBe("'+1");
    expect(escapeCsvValue('@cmd')).toBe("'@cmd");
  });
});

describe('interviewsToCsv', () => {
  it('writes a header and one row per interview with UTC dates', () => {
    const csv = interviewsToCsv([
      { company: 'Acme, Inc', role: 'Dev', date: '2026-09-03T00:00:00.000Z', round: 'HR', status: 'Completed', result: 'Pending', rating: 7 },
    ]);
    const [header, row] = csv.replace('\uFEFF', '').split('\r\n');
    expect(header.startsWith('company,role,date,round,status,result,rating')).toBe(true);
    expect(row.startsWith('"Acme, Inc",Dev,2026-09-03,HR,Completed,Pending,7')).toBe(true);
  });
});
