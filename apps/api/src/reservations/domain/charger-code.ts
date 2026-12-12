import { createHmac, timingSafeEqual } from 'node:crypto';

/** How long one code of a charger's screen lasts (D-149). */
export const CHARGER_CODE_PERIOD_MS = 5 * 60 * 1000;

const CODE_DIGITS = 4;

/**
 * The 4-digit code a charger's screen shows at `at` (D-149): TOTP (RFC 6238) with HMAC-SHA256,
 * a 5-minute step and 4 digits, keyed by the charger's secret. There are no real chargers, so the
 * API computes what their screens would show.
 */
export function chargerCode(secret: string, at: Date): string {
  return codeOfStep(secret, stepOf(at));
}

/**
 * Whether `code` is the charger's code now or in the previous 5 minutes: one that changed while
 * the client was typing it still counts (D-197). Compared in constant time.
 */
export function isChargerCode(secret: string, code: string, now: Date): boolean {
  const given = Buffer.from(code);
  const step = stepOf(now);
  return [step, step - 1].some((candidate) => {
    const expected = Buffer.from(codeOfStep(secret, candidate));
    return expected.length === given.length && timingSafeEqual(expected, given);
  });
}

/** When the code shown at `at` gives way to the next one: the end of its 5-minute step. */
export function chargerCodeValidUntil(at: Date): Date {
  return new Date((stepOf(at) + 1) * CHARGER_CODE_PERIOD_MS);
}

function stepOf(at: Date): number {
  return Math.floor(at.getTime() / CHARGER_CODE_PERIOD_MS);
}

/** HOTP (RFC 4226) of one step: HMAC of the 8-byte counter, then dynamic truncation. */
function codeOfStep(secret: string, step: number): string {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const hmac = createHmac('sha256', secret).update(counter).digest();
  const offset = hmac.readUInt8(hmac.length - 1) & 0x0f;
  const binary = hmac.readUInt32BE(offset) & 0x7fffffff;
  return String(binary % 10 ** CODE_DIGITS).padStart(CODE_DIGITS, '0');
}
