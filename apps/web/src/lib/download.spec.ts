import { afterEach, describe, expect, it, vi } from 'vitest';

import { downloadFile } from './download';

describe('downloadFile', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('clicks a link to the file under its name, then lets the address go', () => {
    vi.useFakeTimers();
    // jsdom has no object URLs.
    const createObjectURL = vi.fn((_blob: Blob) => 'blob:ev/1');
    const revokeObjectURL = vi.fn();
    Object.assign(URL, { createObjectURL, revokeObjectURL });
    const clicked: { href: string; download: string; inDocument: boolean }[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      clicked.push({ href: this.href, download: this.download, inDocument: this.isConnected });
    });

    downloadFile('ev-reservations.csv', 'a,b\r\n', 'text/csv;charset=utf-8');

    expect(createObjectURL.mock.calls[0]?.[0].type).toBe('text/csv;charset=utf-8');
    expect(clicked).toEqual([
      { href: 'blob:ev/1', download: 'ev-reservations.csv', inDocument: true },
    ]);
    expect(document.querySelector('a[download]')).toBeNull();
    expect(revokeObjectURL).not.toHaveBeenCalled();
    vi.runAllTimers();
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:ev/1');
  });
});
