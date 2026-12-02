import { LANGUAGES, TRANSLATIONS } from './translations';

describe('translations', () => {
  const english = Object.keys(TRANSLATIONS['en']);

  it('lists every selectable language', () => {
    expect(LANGUAGES.map((l) => l.code).sort()).toEqual(Object.keys(TRANSLATIONS).sort());
  });

  LANGUAGES.filter((l) => l.code !== 'en').forEach((lang) => {
    it(`${lang.code} translates every English key`, () => {
      const missing = english.filter((k) => !TRANSLATIONS[lang.code][k]);
      expect(missing).toEqual([]);
    });

    it(`${lang.code} keeps the same {placeholders} as English`, () => {
      const holders = (s: string) => (s.match(/\{\w+\}/g) || []).sort().join(',');
      english.forEach((k) => expect(holders(TRANSLATIONS[lang.code][k])).toBe(holders(TRANSLATIONS['en'][k])));
    });
  });
});
