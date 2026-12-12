/** Saves `content` as a file named `fileName` through the browser's download. */
export function downloadFile(fileName: string, content: string, type: string): void {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  // In the document while clicked, which some browsers need for a download.
  document.body.append(link);
  link.click();
  link.remove();
  // Later, so the browser has started the download before the address goes.
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
