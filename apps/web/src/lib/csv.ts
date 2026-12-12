/**
 * A CSV file (RFC 4180) of `rows`, the first being the header. A field with the separator, a quote
 * or a line break goes in quotes, with its quotes doubled. Lines end with CRLF, and the file starts
 * with a byte order mark, so spreadsheets read Polish letters as UTF-8.
 *
 * @param separator `,` by the RFC; `;` for spreadsheets that use a decimal comma (Polish Excel).
 */
export function csvFile(rows: readonly (readonly string[])[], separator: ',' | ';' = ','): string {
  const field = (value: string) =>
    value.includes(separator) || /["\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
  return '\uFEFF' + rows.map((row) => row.map(field).join(separator)).join('\r\n') + '\r\n';
}
