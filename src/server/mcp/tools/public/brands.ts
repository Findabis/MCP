import { z } from 'zod';
import { linkLine, pageUrl } from '@/server/mcp/links';
import type { PublicMcpTool } from '@/server/mcp/registry';
import { summarise } from '@/server/mcp/registry';
import { isPermanentlyClosed } from '@/utils/permanentlyClosed';
import { MATCH_SORT } from '@/utils/searchOrder';
import { publicCaller } from './caller';
import { CATEGORIES } from './catalogue';
import { closedMark } from './clinicRow';
import { brandListOutput, type brandRow } from './outputs';
import { limitInput, offsetInput, readWindow } from './paging';
import { toolCopy } from './summary';

type BrandRow = z.infer<typeof brandRow>;

const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null);

export function toBrandRow(b: any): BrandRow {
    return {
        name: String(b.name ?? ''),
        slug: str(b.slug),
        url: pageUrl('brand', b.slug),
        city: str(b.city),
        country: str(b.country?.name),
        website: str(b.website),
        productCount: Number(b._count?.catalogProducts ?? 0),
        permanentlyClosed: isPermanentlyClosed(b),
    };
}

const brandLine = (r: BrandRow) =>
    `${r.name}${closedMark(r)}${r.slug ? ` [slug: ${r.slug}]` : ''} — ${[r.city, r.country].filter(Boolean).join(', ') || 'location not published'} · ${r.productCount} product${r.productCount === 1 ? '' : 's'}${linkLine(r.url)}`;

export const findBrands: PublicMcpTool = {
    ...toolCopy('find_brands'),
    inputSchema: {
        query: z.string().max(120).optional().describe('Brand name.'),
        category: z.enum(CATEGORIES).optional().describe('Makes this dose form.'),
        // Never the website's Featured order: that puts sponsoring brands first, and a model would read it as a ranking.
        // A query's default is the closest name, ties A to Z, with no payment effect (utils/searchOrder MATCH_SORT)
        sort: z
            .enum(['name_asc', 'name_desc', 'products_desc'])
            .optional()
            .describe('Default closest match with `query`, else name_asc.'),
        limit: limitInput,
        offset: offsetInput,
    },
    outputSchema: brandListOutput,
    scopes: ['public'],
    handler: async ({ query, category, sort: asked, limit = 10, offset = 0 }, ctx) => {
        const api = await publicCaller(ctx);
        const search = query?.trim() || undefined;
        const sort = asked ?? (search ? MATCH_SORT : 'name_asc');
        const res = await readWindow<any>(offset, limit, (page, perPage) =>
            api.brand.getPagedBrands({ search, category, sort, page, perPage }),
        );
        const results = res.items.map(toBrandRow);
        const text = summarise(results.map(brandLine), res.total, 'Narrow with `query` or `category`.', offset);
        const next = results.length
            ? '\nNext: get_brand slug=… for one brand, or find_products query=<brand> for its products.'
            : '';
        return { text: `${text}${next}`, structured: { results, total: res.total } };
    },
};
