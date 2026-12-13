export function csvFile(rows: readonly (readonly string[])[], separator: ',' | ';' = ','): string {
  const field = (value: string) =>
    value.includes(separator) || /["\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
  return '\uFEFF' + rows.map((row) => row.map(field).join(separator)).join('\r\n') + '\r\n';
}
