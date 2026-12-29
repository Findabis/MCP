import { z } from 'zod';
import { GOV_UK_MEDICINE, guideFaqs, NHS_MEDICAL_CANNABIS } from '@/components/pages/Public/TravelGuide/content';
import type { PublicMcpTool } from '@/server/mcp/registry';
import { travelCountry, travelGuide } from '@/server/services/travel/cached';
import type { GuideRule } from '@/server/services/travel/guide';
import { closestCountries, countryCodeOf, countryInput, matchCountry } from './countries';
import { limitInput, offsetInput } from './paging';
import { toolCopy } from './summary';
import {
    countryLinkOf,
    countsOf,
    guideUrl,
    renderTravel,
    STATUSES,
    TRAVEL_DISCLAIMER,
    type TravelOutput,
    toRule,
    travelOutput,
} from './travelShape';

/**
 * The guide's questions about the UK side, quoted as the page prints them, each with the page its answer comes from:
 * inside the UK (the NHS on proving a prescription is yours), leaving and coming back (gov.uk)
 */
const UK_QUESTIONS: [RegExp, string][] = [
    [/inside the UK/, NHS_MEDICAL_CANNABIS],
    [/abroad from the UK/, GOV_UK_MEDICINE],
    [/back into the UK/, GOV_UK_MEDICINE],
];

function ukRulesOf(rules: GuideRule[]): TravelOutput['ukRules'] {
    return guideFaqs(rules).flatMap((f) => {
        const source = UK_QUESTIONS.find(([pattern]) => pattern.test(f.question))?.[1];
        return source ? [{ question: f.question, answer: f.answer, source }] : [];
    });
}

/**
 * Travelling abroad with a prescribed cannabis medicine, from the Findabis travel guide
 * (/travelling-with-medical-cannabis): the same cached reads its pages make (services/travel/cached). A country's
 * checked rule with its official sources and the date someone last checked them, or the countries with one status.
 * Facts with sources, never advice: the answer always carries the guide's own "not legal advice" line.
 */
export const getTravelRules: PublicMcpTool = {
    ...toolCopy('get_travel_rules'),
    inputSchema: {
        country: countryInput.optional().describe('Destination: a name or two-letter code, e.g. "Spain" or "ES".'),
        status: z.enum(STATUSES).optional().describe('List the checked countries with this status instead.'),
        limit: limitInput.describe('With `status`: default 25.'),
        offset: offsetInput,
    },
    outputSchema: travelOutput,
    scopes: ['public'],
    handler: async (args: {
        country?: string;
        status?: (typeof STATUSES)[number];
        limit?: number;
        offset?: number;
    }) => {
        const { country, status, limit = 25, offset = 0 } = args;
        const guide = await travelGuide();
        const rules = guide.rules;
        const base: TravelOutput = {
            disclaimer: TRAVEL_DISCLAIMER,
            guideUrl: guideUrl(),
            lastReviewed: guide.lastReviewed ? guide.lastReviewed.toISOString().slice(0, 10) : null,
            counts: countsOf(rules),
            ukRules: ukRulesOf(rules),
            rule: null,
            countries: [],
        };
        const answer = (structured: TravelOutput) => ({ text: renderTravel(structured), structured });

        if (country) {
            const found = matchCountry(rules, country);
            if (found) {
                const page = await travelCountry(found.slug);
                return answer({ ...base, rule: toRule(page?.rule ?? found, (page?.nearby ?? []) as GuideRule[]) });
            }
            if (countryCodeOf(country) === 'GB') {
                return answer({ ...base, note: 'Inside the UK no permit is needed: see the UK rules below.' });
            }
            // A miss is never "not checked" while a checked country is a spelling away (audit of 2026-11-24)
            const closest = closestCountries(rules, country);
            const note = closest.length
                ? `No checked country is called "${country}". The closest checked countries are listed: call again with one of them.`
                : `No country in the guide matches "${country}". If it is one we have not checked yet, not checked does not mean allowed: ask that country's embassy or high commission before you book.`;
            return answer({ ...base, countries: closest.map(countryLinkOf), note });
        }
        if (status) {
            const all = rules.filter((r) => r.status === status);
            const shown = all.slice(offset, offset + limit).map(countryLinkOf);
            const end = offset + shown.length;
            const note =
                all.length > end
                    ? `Showing ${offset + 1}-${end} of ${all.length}. Next page: offset=${end}.`
                    : undefined;
            return answer({ ...base, countries: shown, countriesTotal: all.length, ...(note ? { note } : {}) });
        }
        return answer({ ...base, note: 'Pass `country` for one country, or `status` to list the countries with it.' });
    },
};
