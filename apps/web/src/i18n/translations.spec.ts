import { describe, expect, it } from 'vitest';

import en from './en.json';
import pl from './pl.json';

/** Every text of a translation file, keyed by its dotted path, e.g. `nav.mix`. */
function texts(tree: Record<string, unknown>, prefix = ''): Map<string, unknown> {
  const result = new Map<string, unknown>();
  for (const [key, value] of Object.entries(tree)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof value === 'object' && value !== null) {
      for (const entry of texts(value as Record<string, unknown>, path)) {
        result.set(...entry);
      }
    } else {
      result.set(path, value);
    }
  }
  return result;
}

function placeholders(text: unknown): string[] {
  return [...String(text).matchAll(/\{\{\s*(\w+)/g)].map(([, name = '']) => name).sort();
}

const polish = texts(pl);
const english = texts(en);

describe('translations', () => {
  it('have the same keys in Polish and in English', () => {
    expect([...english.keys()].sort()).toEqual([...polish.keys()].sort());
  });

  it('have no empty texts', () => {
    for (const [key, text] of [...polish, ...english]) {
      expect(typeof text === 'string' && text.trim() !== '', key).toBe(true);
    }
  });

  it('use the same placeholders in both languages', () => {
    for (const [key, text] of polish) {
      expect(placeholders(english.get(key)), key).toEqual(placeholders(text));
    }
  });
});
