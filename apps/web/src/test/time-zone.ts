import { vi } from 'vitest';

// The device's own zone. In Node, removing TZ again does not bring it back, so tests set it back.
const DEVICE_ZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;

/** Puts the visitor's device in a time zone: the one pages show their times in by default. */
export function visitorIn(timeZone: string): void {
  vi.stubEnv('TZ', timeZone);
}

/** Puts the device back in its own zone; call it after every test that used `visitorIn`. */
export function restoreDeviceZone(): void {
  vi.stubEnv('TZ', DEVICE_ZONE);
  vi.unstubAllEnvs();
}
