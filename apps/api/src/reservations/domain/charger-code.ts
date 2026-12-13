import { createHmac, timingSafeEqual } from 'node:crypto';

export const CHARGER_CODE_PERIOD_MS = 5 * 60 * 1000;

const CODE_DIGITS = 4;

export function chargerCode(secret: string, at: Date): string {
  return codeOfStep(secret, stepOf(at));
}

export function isChargerCode(secret: string, code: string, now: Date): boolean {
  const given = Buffer.from(code);
  const step = stepOf(now);
  return [step, step - 1].some((candidate) => {
    const expected = Buffer.from(codeOfStep(secret, candidate));
    return expected.length === given.length && timingSafeEqual(expected, given);
  });
}

export function chargerCodeValidUntil(at: Date): Date {
  return new Date((stepOf(at) + 1) * CHARGER_CODE_PERIOD_MS);
}

function stepOf(at: Date): number {
  return Math.floor(at.getTime() / CHARGER_CODE_PERIOD_MS);
}

function codeOfStep(secret: string, step: number): string {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const hmac = createHmac('sha256', secret).update(counter).digest();
  const offset = hmac.readUInt8(hmac.length - 1) & 0x0f;
  const binary = hmac.readUInt32BE(offset) & 0x7fffffff;
  return String(binary % 10 ** CODE_DIGITS).padStart(CODE_DIGITS, '0');
}
