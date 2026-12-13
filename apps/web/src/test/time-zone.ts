import { vi } from 'vitest';

const DEVICE_ZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;

export function visitorIn(timeZone: string): void {
  vi.stubEnv('TZ', timeZone);
}

export function restoreDeviceZone(): void {
  vi.stubEnv('TZ', DEVICE_ZONE);
  vi.unstubAllEnvs();
}
