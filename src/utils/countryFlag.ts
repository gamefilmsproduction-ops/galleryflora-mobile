const countryCodes: Record<string, string> = {
  ecuador: 'EC',
  kenya: 'KE',
  netherlands: 'NL',
  'the netherlands': 'NL',
};

function codeToFlag(code: string): string {
  const normalizedCode = code.trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(normalizedCode)) return '🌐';
  return String.fromCodePoint(...[...normalizedCode].map((character) => 127397 + character.charCodeAt(0)));
}

export function countryToFlag(country: string | null): string {
  if (!country) return '🌐';
  const normalizedCountry = country.trim();
  const code = /^[a-z]{2}$/i.test(normalizedCountry)
    ? normalizedCountry
    : countryCodes[normalizedCountry.toLocaleLowerCase()];
  return code ? codeToFlag(code) : '🌐';
}
