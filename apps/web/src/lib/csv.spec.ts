import { describe, expect, it } from 'vitest';

import { csvFile } from './csv';

describe('csvFile', () => {
  it('joins the fields with the separator and the rows with CRLF, after a byte order mark', () => {
    expect(
      csvFile([
        ['Data', 'Ładowarka'],
        ['2026-12-10', 'BRS-01'],
      ]),
    ).toBe('\uFEFFData,Ładowarka\r\n2026-12-10,BRS-01\r\n');
  });

  it('quotes fields with the separator, quotes or line breaks, doubling the quotes', () => {
    expect(csvFile([['Bristol, Temple Meads', 'say "hi"', 'two\nlines', 'plain']])).toBe(
      '\uFEFF"Bristol, Temple Meads","say ""hi""","two\nlines",plain\r\n',
    );
  });

  it('quotes by the separator in use', () => {
    expect(csvFile([['Bristol, Temple Meads', 'a;b']], ';')).toBe(
      '\uFEFFBristol, Temple Meads;"a;b"\r\n',
    );
  });
});
