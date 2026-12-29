import { z } from 'zod';
import type { GuideRule } from '@/server/services/travel/guide';
import { absoluteUrl } from '@/utils/jsonLd/shared';
import {
    LOCAL_ADULT_USE_LABEL,
    LOCAL_MEDICAL_LABEL,
    TRAVEL_DOCUMENT_LABEL,
    TRAVEL_GUIDE_PATH,
    TRAVEL_STATUS,
    travelCountryPath,
} from '@/utils/travelRules';

/**
 * The typed answer of `get_travel_rules`: the travel guide's own rows (services/travel), field by field — the rule as
 * a person checked it, its official sources and the date, never the admin's review note or who reviewed it.
 */
export const STATUSES = ['ALLOWED', 'PERMIT', 'CHECK', 'NOT_ALLOWED'] as const;

/** The guide's own caveat (TravelGuide's DISCLAIMER), carried by every answer */
export const TRAVEL_DISCLAIMER =
    'This is general information from the sources listed, checked on the date shown. It is not legal advice. Rules change: confirm with the embassy before you travel.';

const date = z.string().describe('YYYY-MM-DD');
const status = z.enum(STATUSES);
const countryLink = z.object({ country: z.string(), status, url: z.string().url() });
const count = z.number().int();

const ruleOutput = z.object({
    country: z.string(),
    code: z.string().describe('ISO 3166 alpha-2'),
    url: z.string().url().describe("The country's page in the Findabis travel guide"),
    status: status.describe(
        'ALLOWED with documents, PERMIT needed first, CHECK (unclear: ask the embassy), NOT_ALLOWED',
    ),
    statusLabel: z.string(),
    checkedStatus: status
        .nullable()
        .describe(
            'What the rule said when last checked, when that check is over a year old and the guide now says CHECK',
        ),
    stale: z.boolean().describe('Nobody has re-checked it for a year'),
    reviewedOn: date,
    summary: z.string(),
    documents: z.array(z.string()).describe('What the sources say to carry'),
    maxSupplyDays: z.number().int().nullable().describe('Only when a source states a limit'),
    permitUrl: z.string().nullable(),
    permitLeadDays: z.number().int().nullable().describe('Apply at least this many days before travelling'),
    localMedical: z.string().nullable(),
    localAdultUse: z.string().nullable(),
    strictPenalties: z.boolean(),
    sources: z.array(
        z.object({ kind: z.string(), title: z.string(), publisher: z.string(), url: z.string(), checkedOn: date }),
    ),
    nearby: z.array(countryLink).describe('Checked countries nearby, nearest first'),
});

export const travelOutput = {
    disclaimer: z.string(),
    guideUrl: z.string().url(),
    lastReviewed: date.nullable().describe('The most recent check across every country'),
    counts: z.object({ ALLOWED: count, PERMIT: count, CHECK: count, NOT_ALLOWED: count, total: count }),
    ukRules: z
        .array(z.object({ question: z.string(), answer: z.string(), source: z.string().url() }))
        .describe('Leaving and coming back to the UK, from the guide, each with the gov.uk or NHS page it quotes'),
    rule: ruleOutput.nullable().describe('The asked country; null when none was asked'),
    countries: z
        .array(countryLink)
        .describe(
            'The checked countries with the asked `status`, A–Z, at most 25 (page with `offset`); or the closest names to a country the guide does not have; empty otherwise',
        ),
    countriesTotal: count.optional().describe('How many checked countries have the asked `status`'),
    note: z.string().optional(),
};

export type TravelOutput = z.infer<z.ZodObject<typeof travelOutput>>;
type Rule = NonNullable<TravelOutput['rule']>;

const day = (d: Date | string) => new Date(d).toISOString().slice(0, 10);
export const guideUrl = () => absoluteUrl(TRAVEL_GUIDE_PATH) as string;
export const countryLinkOf = (r: GuideRule) => ({
    country: r.name,
    status: r.status,
    url: absoluteUrl(travelCountryPath(r.name)) as string,
});

export function countsOf(rules: GuideRule[]): TravelOutput['counts'] {
    const of = (s: (typeof STATUSES)[number]) => rules.filter((r) => r.status === s).length;
    return {
        ALLOWED: of('ALLOWED'),
        PERMIT: of('PERMIT'),
        CHECK: of('CHECK'),
        NOT_ALLOWED: of('NOT_ALLOWED'),
        total: rules.length,
    };
}

export function toRule(rule: GuideRule, nearby: GuideRule[]): Rule {
    return {
        ...countryLinkOf(rule),
        code: rule.code,
        statusLabel: TRAVEL_STATUS[rule.status].label,
        checkedStatus: rule.stale && rule.storedStatus !== rule.status ? rule.storedStatus : null,
        stale: rule.stale,
        reviewedOn: day(rule.reviewedAt),
        summary: rule.summary,
        documents: rule.documents.map((d) => TRAVEL_DOCUMENT_LABEL[d]),
        maxSupplyDays: rule.maxSupplyDays ?? null,
        permitUrl: rule.permitUrl ?? null,
        permitLeadDays: rule.permitLeadDays ?? null,
        localMedical: rule.localMedical ? LOCAL_MEDICAL_LABEL[rule.localMedical] : null,
        localAdultUse: rule.localAdultUse ? LOCAL_ADULT_USE_LABEL[rule.localAdultUse] : null,
        strictPenalties: rule.strictPenalties,
        sources: rule.sources.map((s) => ({
            kind: s.kind,
            title: s.title,
            publisher: s.publisher,
            url: s.url,
            checkedOn: day(s.checkedAt),
        })),
        nearby: nearby.map(countryLinkOf),
    };
}

const statusWord = (s: (typeof STATUSES)[number]) => TRAVEL_STATUS[s].short.toLowerCase();

export function renderTravel(o: TravelOutput): string {
    const r = o.rule;
    const lines: (string | null | false)[] = r
        ? [
              `${r.country}: ${r.statusLabel}${r.stale ? ` (last confirmed ${r.reviewedOn}; may be out of date)` : ` (checked ${r.reviewedOn})`}`,
              r.checkedStatus && `When last checked it said: ${TRAVEL_STATUS[r.checkedStatus].label}.`,
              r.summary,
              r.documents.length > 0 && `Carry: ${r.documents.join('; ')}`,
              r.maxSupplyDays != null && `Supply limit: ${r.maxSupplyDays} days`,
              r.permitUrl &&
                  `Permit: ${r.permitUrl}${r.permitLeadDays ? ` (apply at least ${r.permitLeadDays} days ahead)` : ''}`,
              r.strictPenalties &&
                  'Severe penalties: do not carry cannabis medicines unless the country has confirmed in writing that you may.',
              r.localMedical && `Medical cannabis locally: ${r.localMedical}`,
              r.sources.length > 0 &&
                  `Sources:\n${r.sources.map((s) => `  ${s.title} (${s.publisher}, checked ${s.checkedOn}) ${s.url}`).join('\n')}`,
              r.nearby.length > 0 &&
                  `Nearby: ${r.nearby.map((n) => `${n.country} (${statusWord(n.status)})`).join(', ')}`,
              `Page: ${r.url}`,
          ]
        : [
              `Findabis travel guide: ${o.counts.total} countries checked — ${STATUSES.map((s) => `${o.counts[s]} ${statusWord(s)}`).join(', ')}${o.lastReviewed ? `; last check ${o.lastReviewed}` : ''}.`,
              o.countries.length > 0 &&
                  `${o.countries.map((c) => `${c.country} (${statusWord(c.status)}) ${c.url}`).join('\n')}`,
              o.note ?? null,
          ];
    const uk = o.ukRules.map((q) => `Q: ${q.question}\nA: ${q.answer}`).join('\n');
    return [...lines, uk && `UK rules:\n${uk}`, `Guide: ${o.guideUrl}`, o.disclaimer].filter(Boolean).join('\n');
}
