import { z } from 'zod';
import { linkLine } from '@/server/mcp/links';
import { McpToolError, type PublicMcpTool, summarise } from '@/server/mcp/registry';
import { MATCH_SORT } from '@/utils/searchOrder';
import { CREATOR_LINK_KEYS } from '@/utils/social-links';
import { publicCaller } from './caller';
import { closedMark } from './clinicRow';
import { countryInput, matchCountry } from './countries';
import { entityPageFaqs } from './faqs';
import { slugInput } from './listing';
import { CREATOR_NOTE, creatorOutput, renderCreator, toCreatorDetail, toCreatorRow } from './makerShape';
import { creatorListOutput, type creatorRow } from './outputs';
import { limitInput, offsetInput, readWindow } from './paging';
import { toolCopy } from './summary';

type CreatorRow = z.infer<typeof creatorRow>;

const creatorLine = (r: CreatorRow) =>
    `${r.name}${closedMark(r)}${r.slug ? ` [slug: ${r.slug}]` : ''} — ${[r.city, r.country].filter(Boolean).join(', ') || 'location not published'}${linkLine(r.url)}`;

/**
 * /creators for a model: the directory's own procedure (`creator.getPaged`), A–Z, newest or a query's closest match,
 * never its Featured order (that puts a sponsoring creator first, and a model would read it as a ranking). A creator is never reviewed, so
 * there is no rating to sort or filter by.
 */
export const findCreators: PublicMcpTool = {
    ...toolCopy('find_creators'),
    inputSchema: {
        query: z.string().max(100).optional().describe('Creator name, or words from their profile.'),
        country: countryInput.optional().describe('Where they are based, e.g. "United Kingdom".'),
        platform: z.enum(CREATOR_LINK_KEYS).optional().describe('A network they list.'),
        sort: z
            .enum(['name_asc', 'name_desc', 'newest'])
            .optional()
            .describe('Default closest match with `query`, else name_asc.'),
        limit: limitInput,
        offset: offsetInput,
    },
    outputSchema: creatorListOutput,
    scopes: ['public'],
    handler: async ({ query, country, platform, sort: asked, limit = 10, offset = 0 }, ctx) => {
        const api = await publicCaller(ctx);
        let countryId: number | undefined;
        if (country) {
            const { countries } = await api.creator.getFilters();
            const match = matchCountry(countries as { id: number; name: string }[], country);
            if (!match) {
                const names = (countries as { name: string }[]).map((c) => c.name).join(', ');
                const note = `No creators listed in "${country}". Countries with creators: ${names || 'none yet'}.`;
                return { text: note, structured: { results: [], total: 0, note } };
            }
            countryId = match.id;
        }
        const search = query?.trim() || undefined;
        const sort = asked ?? (search ? MATCH_SORT : 'name_asc');
        const res = await readWindow<any>(offset, limit, (page, perPage) =>
            api.creator.getPaged({ search, countryId, network: platform, sort, page, perPage }),
        );
        const results = res.items.map(toCreatorRow);
        const text = summarise(
            results.map(creatorLine),
            res.total,
            'Narrow with `query`, `country` or `platform`.',
            offset,
        );
        const next = results.length ? '\nNext: get_creator slug=… for their channels, videos and shop link.' : '';
        return { text: `${text}${next}\n(${CREATOR_NOTE})`, structured: { results, total: res.total } };
    },
};

/** The page's own reads: the creator (live ones only), its videos and shop, its FAQs. The row id never leaves */
export const getCreator: PublicMcpTool = {
    ...toolCopy('get_creator'),
    inputSchema: { slug: slugInput },
    outputSchema: creatorOutput,
    scopes: ['public'],
    handler: async ({ slug }: { slug: string }, ctx) => {
        const api = await publicCaller(ctx);
        const row: any = await api.creator.getBySlug({ slugOrId: slug }).catch(() => null);
        // Found by its slug, never by an id: the procedure also opens a creator by row id
        if (!row || typeof row.slug !== 'string' || row.slug.toLowerCase() !== slug.toLowerCase()) {
            throw new McpToolError(`No creator with slug "${slug}". Use find_creators or search_directory to find it.`);
        }
        const [showcase, faqs] = await Promise.all([
            api.creator.getShowcase({ creatorId: row.id }).catch(() => null),
            entityPageFaqs('CREATOR', row.id),
        ]);
        const structured = toCreatorDetail(row, showcase as never, faqs);
        return { text: renderCreator(structured), structured };
    },
};
