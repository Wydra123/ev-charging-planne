// Crockford's Base32: no I, L, O or U, so a number read out or typed in is not misread.
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const CHARACTERS = 4;
const BITS_PER_CHARACTER = 5;

/**
 * The short number of a reservation shown to people, e.g. `R-7Q4K` in the reminder e-mail and the
 * admin panel: the first 20 bits of its id in Crockford's Base32. About one pair in a million
 * shares a number, so it is for reading out, never for finding a reservation by.
 */
export function reservationNumber(id: string): string {
  const hexDigits = (CHARACTERS * BITS_PER_CHARACTER) / 4;
  const bits = Number.parseInt(id.replaceAll('-', '').slice(0, hexDigits), 16);
  let code = '';
  for (let index = CHARACTERS - 1; index >= 0; index -= 1) {
    code += ALPHABET.charAt((bits >> (index * BITS_PER_CHARACTER)) & 0b11111);
  }
  return `R-${code}`;
}
