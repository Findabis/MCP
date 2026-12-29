import { z } from 'zod';
import { db } from '@/server/db';
import type { PublicMcpTool } from '@/server/mcp/registry';
import { type BaseTally, loadCatalogueStatistics } from '@/server/services/statistics/catalogue';
import { loadStatistics } from '@/server/services/statistics/compute';
import { loadGrowth } from '@/server/services/statistics/snapshot';
import type { Tally } from '@/server/services/statistics/types';
import { cached } from '@/server/utils/cache';
import { absoluteUrl } from '@/utils/jsonLd/shared';
import { terpenePagePath } from '@/utils/profileLibraryMode';
import { toolCopy } from './summary';

/**
 * "UK medical cannabis in numbers" (`/statistics`) as data: the same three reads the page makes, under the page's own
 * cache keys, so a figure here is the figure there. Counts only: no pharmacy or product is named and no medicine is
 * priced; the only prices are clinic fees, which are services (services/statistics/types.ts). Each answer is a few
 * small tables, every one saying what a row counts.
 */
const PAGE = '/statistics';
const TTL = 600_000;
const ROWS = 25;
export const STATISTICS_SECTIONS = ['overview', 'fees', 'products', 'strains', 'growth'] as const;
type Section = (typeof STATISTICS_SECTIONS)[number];

const NOTE =
    'Live counts from the Findabis UK directory, free to cite (CC BY 4.0) with the date and the page. They count listings and catalogue records: never stock, sales, prescriptions or patients. Clinic fees are the only prices.';

type Cell = string | number | null;
type Table = { title: string; counts: string; columns: string[]; rows: Cell[][] };

const outputSchema = {
    asOf: z.string(),
    section: z.enum(STATISTICS_SECTIONS),
    otherSections: z.array(z.enum(STATISTICS_SECTIONS)),
    tables: z.array(
        z.object({
            title: z.string(),
            counts: z.string().describe('What a row counts, and of what'),
            columns: z.array(z.string()),
            rows: z.array(z.array(z.union([z.string(), z.number(), z.null()]))),
        }),
    ),
    url: z.string().url(),
    csvUrl: z.string().url(),
    licence: z.string().url(),
    note: z.string(),
};

/** A terpene's own page, while the profile library is switched on: the page's own rule */
const terpeneHref = (slug: string) => terpenePagePath({ slug }) ?? undefined;

const stats = () => cached('page:statistics', TTL, () => loadStatistics(db), undefined, false);
const growth = () => cached('page:statisticsGrowth', TTL, () => loadGrowth(db), undefined, false);
const catalogue = () =>
    cached('page:statisticsCatalogue', TTL, () => loadCatalogueStatistics(db, terpeneHref), undefined, false);

const tally = (title: string, counts: string, label: string, rows: Tally[]): Table => ({
    title,
    counts,
    columns: [label, 'Count'],
    rows: rows.slice(0, ROWS).map((row) => [row.label, row.count]),
});

const based = (title: string, what: string, label: string, t: BaseTally, of?: number): Table => {
    const left = t.rows.length > ROWS ? `; the ${ROWS} largest of ${t.rows.length}` : '';
    const whole = of == null ? '' : ` (of ${of} listed)`;
    return tally(title, `${what}: ${t.base}${whole}; ${t.rest} counted by no row${left}`, label, t.rows);
};

const BUILD: Record<Section, () => Promise<Table[]>> = {
    overview: async () => {
        const s = await stats();
        return [
            {
                title: 'What the UK directory lists',
                counts: 'Public listings and catalogue records today',
                columns: ['Kind', 'Count'],
                rows: Object.entries(s.counts).map(([kind, count]) => [kind, count]),
            },
            {
                title: 'Clinics and pharmacies by nation',
                counts: 'Where each is based; many clinics consult online UK-wide',
                columns: ['Nation', 'Clinics', 'Pharmacies'],
                rows: s.nations.map((n) => [n.nation, n.clinics, n.pharmacies]),
            },
            tally(
                'How clinics see patients',
                `Listed clinics offering each; ${s.acceptingEnquiries} take new-patient enquiries through Findabis`,
                'Consultation',
                s.consultations,
            ),
        ];
    },
    fees: async () => {
        const { fees } = await stats();
        return [
            {
                title: 'Clinic fees, GBP',
                counts: `${fees.publishing} of ${fees.of} listed clinics publish a comparable fee; ${fees.membership} of them charge a membership. Each row is across the clinics that state that fee`,
                columns: ['Fee', 'Clinics stating it', 'Median', 'Lowest', 'Highest'],
                rows: fees.summaries.map((f) => [f.label, f.clinics, f.median, f.lowest, f.highest]),
            },
        ];
    },
    products: async () => {
        const [s, c] = await Promise.all([stats(), catalogue()]);
        return [
            tally('Products by form', 'Public products in the catalogue', 'Form', s.productsByCategory),
            tally('Flower and hash by stated THC', 'Products whose THC is stated, banded', 'THC', s.flowerThc),
            based('Products by brand', 'Public products', 'Brand', c.brands),
            tally('Brands by size', 'Listed brands with a product, each once', 'Products made', c.brandSizes),
        ];
    },
    strains: async () => {
        const [s, c] = await Promise.all([stats(), catalogue()]);
        return [
            tally('Strains by type', 'Approved strain records', 'Type', s.strainsByType),
            based('Terpenes on strains', 'Strains listing a terpene', 'Terpene', c.strainTerpenes, c.strainTerpenes.of),
            based(
                'Terpenes on products',
                'Products stating their own profile',
                'Terpene',
                c.productTerpenes,
                c.productTerpenes.of,
            ),
        ];
    },
    growth: async () => {
        const [g, c] = await Promise.all([growth(), catalogue()]);
        const columns = ['Month', 'Clinics', 'Pharmacies', 'Products', 'Strains'];
        return [
            {
                title: 'The directory month by month',
                counts: 'What was listed at the end of each month, from the day Findabis began keeping it',
                columns,
                rows: g.map((m) => [m.month, m.clinics, m.pharmacies, m.products, m.strains]),
            },
            {
                title: 'When today’s records were added',
                counts: 'Records listed today, by the month each was created on Findabis: not openings or launches',
                columns,
                rows: c.added.slice(-24).map((m) => [m.month, m.clinics, m.pharmacies, m.products, m.strains]),
            },
        ];
    },
};

const render = (table: Table) =>
    [
        `${table.title} (${table.counts})`,
        `  ${table.columns.join(' | ')}`,
        ...table.rows.map((row) => `  ${row.map((cell) => cell ?? '–').join(' | ')}`),
    ].join('\n');

export const getStatistics: PublicMcpTool = {
    ...toolCopy('get_statistics'),
    inputSchema: {
        section: z.enum(STATISTICS_SECTIONS).optional().describe('Which figures. Default overview.'),
    },
    outputSchema,
    scopes: ['public'],
    handler: async ({ section }: { section?: Section }) => {
        const chosen = section ?? 'overview';
        const tables = (await BUILD[chosen]()).filter((table) => table.rows.length > 0);
        const asOf = new Date().toISOString().slice(0, 10);
        const url = absoluteUrl(PAGE);
        const otherSections = STATISTICS_SECTIONS.filter((s) => s !== chosen);
        const text = [
            `UK medical cannabis in numbers: ${chosen}, as of ${asOf}`,
            ...(tables.length ? tables.map(render) : ['No figures to show for this section yet.']),
            `Other sections: ${otherSections.join(', ')}.\n${url}\n${NOTE}`,
        ].join('\n\n');
        return {
            text,
            structured: {
                asOf,
                section: chosen,
                otherSections,
                tables,
                url,
                csvUrl: absoluteUrl(`${PAGE}/data.csv`),
                licence: 'https://creativecommons.org/licenses/by/4.0/',
                note: NOTE,
            },
        };
    },
};
