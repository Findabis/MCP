import { z } from 'zod';
import { linkLine } from '@/server/mcp/links';
import { McpToolError, type PublicMcpTool, summarise } from '@/server/mcp/registry';
import { MATCH_SORT } from '@/utils/searchOrder';
import { toSlug } from '@/utils/slug';
import { publicCaller } from './caller';
import { closedMark } from './clinicRow';
import { countryInput, matchCountry } from './countries';
import { entityPageFaqs } from './faqs';
import { slugInput } from './listing';
import { renderSupplier, supplierOutput, toSupplierDetail, toSupplierRow, typeWords } from './makerShape';
import { SUPPLIER_TYPES, supplierListOutput, type supplierRow } from './outputs';
import { limitInput, offsetInput, readWindow } from './paging';
import { toolCopy } from './summary';

type SupplierRow = z.infer<typeof supplierRow>;

const supplierLine = (r: SupplierRow) =>
    `${r.name}${closedMark(r)}${r.slug ? ` [slug: ${r.slug}]` : ''} — ${typeWords(r.types) || 'supplier'} · ${[r.city, r.country].filter(Boolean).join(', ') || 'location not published'} · ${r.productCount} product${r.productCount === 1 ? '' : 's'}${linkLine(r.url)}`;

/**
 * /suppliers for a model (`supplier.getPagedCultivators`): the cultivators, importers, manufacturers, packagers and
 * distributors behind UK products. A–Z, or a query's closest match first, never Featured (the rows carry `sponsored`,
 * which no answer names). The card's product count is public; stock, batches and wholesale prices are not, and no row
 * has a slot for them.
 */
export const findSuppliers: PublicMcpTool = {
    ...toolCopy('find_suppliers'),
    inputSchema: {
        query: z.string().max(120).optional().describe('Supplier name, or words from its profile.'),
        type: z.enum(SUPPLIER_TYPES).optional().describe('Its role in the supply chain.'),
        country: countryInput.optional().describe('Where it is based, e.g. "Canada".'),
        sort: z
            .enum(['name_asc', 'name_desc'])
            .optional()
            .describe('Default closest match with `query`, else name_asc.'),
        limit: limitInput,
        offset: offsetInput,
    },
    outputSchema: supplierListOutput,
    scopes: ['public'],
    handler: async ({ query, type, country, sort: asked, limit = 10, offset = 0 }, ctx) => {
        const api = await publicCaller(ctx);
        let countryId: number | undefined;
        if (country) {
            const countries = (await api.supplier.getCultivatorCountries()) as {
                id: number;
                name: string;
                code: string;
            }[];
            const match = matchCountry(countries, country);
            if (!match) {
                const note = `No suppliers listed in "${country}". Countries with suppliers: ${countries.map((c) => c.name).join(', ') || 'none yet'}.`;
                return { text: note, structured: { results: [], total: 0, note } };
            }
            countryId = match.id;
        }
        const search = query?.trim() || undefined;
        const sort = asked ?? (search ? MATCH_SORT : 'name_asc');
        const res = await readWindow<any>(offset, limit, (page, perPage) =>
            api.supplier.getPagedCultivators({ search, supplierType: type, countryId, sort, page, perPage }),
        );
        const results = res.items.map(toSupplierRow);
        const text = summarise(
            results.map(supplierLine),
            res.total,
            'Narrow with `query`, `type` or `country`.',
            offset,
        );
        const next = results.length ? '\nNext: get_supplier slug=… for its brands and products.' : '';
        return { text: `${text}${next}`, structured: { results, total: res.total } };
    },
};

/** The page's own read (`supplier.getBySlug`), opened by its slug only, and the page's FAQs */
export const getSupplier: PublicMcpTool = {
    ...toolCopy('get_supplier'),
    inputSchema: { slug: slugInput },
    outputSchema: supplierOutput,
    scopes: ['public'],
    handler: async ({ slug }: { slug: string }, ctx) => {
        const api = await publicCaller(ctx);
        const row: any = await api.supplier.getBySlug({ slug }).catch(() => null);
        // The page procedure also opens a supplier by id or by its name; this tool answers to the page slug alone
        const own = typeof row?.slug === 'string' ? row.slug : null;
        const carries = own
            ? own.toLowerCase() === slug.toLowerCase()
            : Boolean(row?.name) && toSlug(row.name) === slug;
        if (!row || !carries) {
            throw new McpToolError(
                `No supplier with slug "${slug}". Use find_suppliers or search_directory to find it.`,
            );
        }
        const structured = toSupplierDetail(row, own ?? slug, await entityPageFaqs('SUPPLIER', row.id));
        return { text: renderSupplier(structured), structured };
    },
};
