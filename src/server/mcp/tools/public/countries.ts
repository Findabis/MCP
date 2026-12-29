import { z } from 'zod';

/**
 * A country as a person types it — "Spain", "ES", "St. Lucia", "Côte d’Ivoire", "South Korea", "Burma" — matched
 * to the row a directory's own country list carries (audit of 2026-11-24: a checked country must never read as
 * "not checked" because of a full stop, a curly apostrophe or an older name). Letters, spaces and the punctuation
 * country names use; the value is a lookup key and nothing else.
 */
export const countryInput = z
    .string()
    .trim()
    .min(2)
    .max(60)
    .regex(/^\p{L}[\p{L} .'’‘&()-]*$/u, 'A country name or its two-letter code');

/**
 * Other names and spellings, folded (see `foldCountry`), to the ISO alpha-2 code the rows carry. England, Scotland,
 * Wales and Northern Ireland are the UK; "Korea" is read as the South. A name that could mean two countries
 * ("Congo") is left out, so the closest names are offered instead.
 */
const ALIASES: Record<string, string> = {
    uk: 'GB',
    britain: 'GB',
    'great britain': 'GB',
    england: 'GB',
    scotland: 'GB',
    wales: 'GB',
    'northern ireland': 'GB',
    'united kingdom of great britain and northern ireland': 'GB',
    us: 'US',
    usa: 'US',
    america: 'US',
    'united states of america': 'US',
    holland: 'NL',
    uae: 'AE',
    emirates: 'AE',
    'czech republic': 'CZ',
    turkiye: 'TR',
    korea: 'KR',
    'republic of korea': 'KR',
    dprk: 'KP',
    'democratic peoples republic of korea': 'KP',
    'ivory coast': 'CI',
    'cabo verde': 'CV',
    'east timor': 'TL',
    swaziland: 'SZ',
    burma: 'MM',
    vatican: 'VA',
    'holy see': 'VA',
    'vatican city state': 'VA',
    macau: 'MO',
    drc: 'CD',
    'dr congo': 'CD',
    'congo kinshasa': 'CD',
    'democratic republic of congo': 'CD',
    'congo brazzaville': 'CG',
    'republic of congo': 'CG',
    'russian federation': 'RU',
    'viet nam': 'VN',
    'lao pdr': 'LA',
    'islamic republic of iran': 'IR',
    'syrian arab republic': 'SY',
    'republic of moldova': 'MD',
    'united republic of tanzania': 'TZ',
    macedonia: 'MK',
    'federated states of micronesia': 'FM',
    'brunei darussalam': 'BN',
    'state of palestine': 'PS',
    'hong kong sar': 'HK',
    bosnia: 'BA',
    bvi: 'VG',
    usvi: 'VI',
};

/**
 * One key for every spelling: accents folded, lower case, curly and straight apostrophes and full stops dropped,
 * "&" as "and", hyphens and brackets as spaces, a leading "the" dropped and "saint" as "st" — so "St. Lucia",
 * "Saint Lucia" and "St Lucia", or "Côte d’Ivoire" and "Cote d'Ivoire", are one country.
 */
export const foldCountry = (value: string) =>
    value
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .toLowerCase()
        .replace(/['’‘.]/g, '')
        .replace(/&/g, ' and ')
        .replace(/[-()]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .replace(/^the /, '')
        .replace(/(^| )saint( |$)/g, '$1st$2');

/** The typed country's ISO code when it is a code or a known other name, else null */
export function countryCodeOf(typed: string): string | null {
    const key = foldCountry(typed);
    return ALIASES[key] ?? (/^[a-z]{2}$/.test(key) ? key.toUpperCase() : null);
}

type CountryRow = { name: string; code?: string | null };

/** The row a typed country names, by code, name or other name; null when none does */
export function matchCountry<T extends CountryRow>(rows: T[], typed: string): T | null {
    const key = foldCountry(typed);
    const code = countryCodeOf(typed);
    return (
        (code ? rows.find((r) => r.code?.toUpperCase() === code) : undefined) ??
        rows.find((r) => foldCountry(r.name) === key) ??
        null
    );
}

/** Edits between two short keys, a swapped pair of letters counting as one ("Spian" is one slip from "Spain") */
function distance(a: string, b: string): number {
    const cols = b.length + 1;
    const d = new Array<number>((a.length + 1) * cols).fill(0);
    const at = (i: number, j: number) => d[i * cols + j] ?? 0;
    for (let i = 0; i <= a.length; i++) d[i * cols] = i;
    for (let j = 0; j <= b.length; j++) d[j] = j;
    for (let i = 1; i <= a.length; i++) {
        for (let j = 1; j <= b.length; j++) {
            const cost = a[i - 1] === b[j - 1] ? 0 : 1;
            let best = Math.min(at(i - 1, j) + 1, at(i, j - 1) + 1, at(i - 1, j - 1) + cost);
            if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
                best = Math.min(best, at(i - 2, j - 2) + 1);
            d[i * cols + j] = best;
        }
    }
    return at(a.length, b.length);
}

/**
 * The rows a typed name probably meant when nothing matched: names that contain it or that it contains ("Congo" →
 * both Congos), then names a few typing slips away ("Sweeden" → Sweden). At most `limit`, closest first.
 */
export function closestCountries<T extends CountryRow>(rows: T[], typed: string, limit = 5): T[] {
    const key = foldCountry(typed);
    if (key.length < 3) return [];
    const slips = key.length < 6 ? 1 : key.length < 10 ? 2 : 3;
    const scored = rows.flatMap((row) => {
        const name = foldCountry(row.name);
        if (name.includes(key) || key.includes(name)) return [{ row, score: 0 }];
        const d = Math.abs(name.length - key.length) > slips ? slips + 1 : distance(key, name);
        return d <= slips ? [{ row, score: d }] : [];
    });
    return scored
        .sort((a, b) => a.score - b.score || a.row.name.localeCompare(b.row.name))
        .slice(0, limit)
        .map((s) => s.row);
}
