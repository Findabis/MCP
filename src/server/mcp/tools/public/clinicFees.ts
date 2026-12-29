import { z } from 'zod';
import { pageUrl } from '@/server/mcp/links';
import { type PublicMcpTool, summarise } from '@/server/mcp/registry';
import { FEE_SORTS, type FeeRow, type FeeSort, sortFeeRows } from '@/server/services/statistics/clinicFeeTable';
import { FEE_CHANGES_SHOWN } from '@/server/services/statistics/feeChanges';
import { loadFeeTable } from '@/server/services/statistics/feeTableCache';
import { absoluteUrl } from '@/utils/jsonLd/shared';
import { UK_NATIONS, type UkNation } from '@/utils/ukNation';
import { money } from './clinicRow';
import { limitInput, offsetInput } from './paging';
import { toolCopy } from './summary';

/**
 * The clinic fees guide (`/clinics/clinic-fees`) as data: every listed UK clinic that publishes fees, each fee as the
 * clinic states it, a first, second and third year under the directory's default scenario, its reduced-fee schemes
 * in its own words, and the latest fee changes. One read with the page (`loadFeeTable`), so the two never disagree.
 * Clinic fees are services; no medicine is priced here (reg. 284). The order is the caller's choice of column.
 */
const GUIDE = '/clinics/clinic-fees';
const SCENARIO = 'A new patient, four follow-ups and a prescription every month; clinic fees only.';
const NOTE =
    'Clinic fees as each clinic publishes them (consultations, membership, the clinic’s prescription fee). The pharmacy charges for the medicine, which is never included. Totals are worked out only where the clinic states every part. Check the clinic’s own fees page before relying on a figure.';

const amount = z.number().nullable().describe('GBP; null when the clinic does not state it');

const row = z.object({
    name: z.string(),
    slug: z.string().nullable(),
    url: z.string().url().nullable(),
    place: z.string().nullable(),
    nation: z.string().nullable(),
    video: z.boolean(),
    inPerson: z.boolean(),
    firstConsultation: amount,
    followUp: amount,
    repeatPrescription: amount,
    yearOne: amount.describe('GBP, under `scenario`; null unless every part is stated'),
    yearTwo: amount,
    threeYears: amount,
    fees: z.array(z.object({ label: z.string(), amount: z.number() })).describe('Every fee the clinic states'),
    reducedFees: z
        .array(
            z.object({
                name: z.string(),
                whoQualifies: z.string(),
                reduction: z.string().nullable(),
                url: z.string().url().nullable(),
            }),
        )
        .describe('Schemes in the clinic’s own words; it decides who qualifies'),
    feesPage: z.string().url().nullable().describe('The clinic’s own fees page: the source'),
    priceListUpdatedOn: z.string().nullable(),
    acceptsNewPatients: z.boolean().nullable(),
    acceptsTransfers: z.boolean().nullable(),
    cqcRating: z.string().nullable(),
});

const outputSchema = {
    asOf: z.string(),
    currency: z.literal('GBP'),
    scenario: z.string().describe('What the yearly totals assume'),
    results: z.array(row),
    total: z.number().int(),
    clinicsPublishingFees: z.number().int(),
    clinicsNotPublishingFees: z.number().int(),
    recentChanges: z
        .array(
            z.object({
                date: z.string(),
                clinics: z.array(z.object({ name: z.string(), slug: z.string().nullable() })),
                changes: z.array(z.object({ fee: z.string(), from: z.number().nullable(), to: z.number().nullable() })),
            }),
        )
        .describe('The latest price-list changes, newest first'),
    guideUrl: z.string().url(),
    csvUrl: z.string().url(),
    note: z.string(),
};

const toRow = (r: FeeRow) => ({
    name: r.name,
    slug: r.slug,
    url: pageUrl('clinic', r.slug),
    place: r.place,
    nation: r.nation ?? r.island,
    video: r.video,
    inPerson: r.inPerson,
    firstConsultation: r.firstConsultation,
    followUp: r.followUp,
    repeatPrescription: r.repeatPrescription,
    yearOne: r.yearOne,
    yearTwo: r.yearTwo,
    threeYears: r.threeYears,
    fees: r.fees.map((fee) => ({ label: fee.label, amount: fee.value })),
    reducedFees: r.schemes.map(({ name, whoQualifies, reduction, url }) => ({ name, whoQualifies, reduction, url })),
    feesPage: r.feesPageUrl,
    priceListUpdatedOn: r.updatedAt?.slice(0, 10) ?? null,
    acceptsNewPatients: r.acceptsNew,
    acceptsTransfers: r.acceptsTransfers,
    cqcRating: r.cqc?.rating ?? null,
});

const or = (v: number | null) => (v == null ? 'not stated' : money(v));

function line(r: ReturnType<typeof toRow>): string {
    const schemes = r.reducedFees.length
        ? `\n  Reduced fees: ${r.reducedFees.map((s) => `${s.name} (${s.whoQualifies}${s.reduction ? `: ${s.reduction}` : ''})`).join('; ')}`
        : '';
    return `${r.name}${r.place ? `, ${r.place}` : ''} — first ${or(r.firstConsultation)}, follow-up ${or(r.followUp)}, repeat prescription ${or(r.repeatPrescription)}; year one ${or(r.yearOne)}, year two ${or(r.yearTwo)}, three years ${or(r.threeYears)}${r.slug ? ` [slug: ${r.slug}]` : ''}${schemes}${r.url ? `\n  ${r.url}` : ''}`;
}

type Input = { sort?: FeeSort; nation?: UkNation; reducedFees?: boolean; limit?: number; offset?: number };

export const getClinicFees: PublicMcpTool = {
    ...toolCopy('get_clinic_fees'),
    inputSchema: {
        sort: z.enum(FEE_SORTS).optional().describe('Lowest first on that fee; default name (A-Z).'),
        nation: z.enum(UK_NATIONS).optional().describe('Clinics based in that nation.'),
        reducedFees: z.boolean().optional().describe('Only clinics that state a reduced-fee scheme.'),
        limit: limitInput,
        offset: offsetInput,
    },
    outputSchema,
    scopes: ['public'],
    handler: async ({ sort, nation, reducedFees, limit, offset }: Input) => {
        const table = await loadFeeTable();
        // A scheme can sit on a price list that states no comparable fee, so that question reads every open clinic
        const pool: FeeRow[] = reducedFees ? [...table.priced, ...table.unpriced] : table.priced;
        const kept = sortFeeRows(
            pool.filter((r) => (!nation || r.nation === nation) && (!reducedFees || r.schemes.length > 0)),
            sort ?? 'name',
        );
        const skip = offset ?? 0;
        const results = kept.slice(skip, skip + (limit ?? 10)).map(toRow);
        const shown = new Set(kept.map((r) => r.id));
        const recentChanges = table.changes
            .map((entry) => ({ ...entry, clinics: entry.clinics.filter((c) => shown.has(c.id)) }))
            .filter((entry) => entry.clinics.length > 0)
            .slice(0, FEE_CHANGES_SHOWN)
            .map((entry) => ({
                date: entry.at.slice(0, 10),
                clinics: entry.clinics.map(({ name, slug }) => ({ name, slug })),
                changes: entry.changes.map(({ label, from, to }) => ({ fee: label, from, to })),
            }));
        const guideUrl = absoluteUrl(GUIDE);
        const hint = reducedFees
            ? 'No listed clinic states a reduced-fee scheme for that filter; clinics add them to their own price list.'
            : 'Drop the nation filter, or see find_clinics for clinics that publish no fees.';
        const changed = recentChanges.length
            ? `Recent fee changes:\n${recentChanges.map((c) => `  ${c.date} ${c.clinics.map((x) => x.name).join(', ')}: ${c.changes.map((x) => `${x.fee} ${or(x.from)} → ${or(x.to)}`).join('; ')}`).join('\n')}`
            : null;
        const text = [
            `Clinic fees. Yearly totals assume: ${SCENARIO}`,
            summarise(results.map(line), kept.length, hint, skip),
            changed,
            `${guideUrl}\n${NOTE}`,
        ]
            .filter(Boolean)
            .join('\n\n');
        return {
            text,
            structured: {
                asOf: new Date().toISOString().slice(0, 10),
                currency: 'GBP' as const,
                scenario: SCENARIO,
                results,
                total: kept.length,
                clinicsPublishingFees: table.priced.length,
                clinicsNotPublishingFees: table.unpriced.length,
                recentChanges,
                guideUrl,
                csvUrl: absoluteUrl(`${GUIDE}/data.csv`),
                note: NOTE,
            },
        };
    },
};
