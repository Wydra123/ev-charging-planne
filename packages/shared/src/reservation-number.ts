const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const CHARACTERS = 4;
const BITS_PER_CHARACTER = 5;

export function reservationNumber(id: string): string {
  const hexDigits = (CHARACTERS * BITS_PER_CHARACTER) / 4;
  const bits = Number.parseInt(id.replaceAll('-', '').slice(0, hexDigits), 16);
  let code = '';
  for (let index = CHARACTERS - 1; index >= 0; index -= 1) {
    code += ALPHABET.charAt((bits >> (index * BITS_PER_CHARACTER)) & 0b11111);
  }
  return `R-${code}`;
}
