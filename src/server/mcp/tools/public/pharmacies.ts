import { z } from 'zod';
import { linkLine, pageUrl } from '@/server/mcp/links';
import type { PublicMcpTool } from '@/server/mcp/registry';
import { summarise } from '@/server/mcp/registry';
import { closedLast, isPermanentlyClosed } from '@/utils/permanentlyClosed';
import { MATCH_SORT } from '@/utils/searchOrder';
import { publicCaller } from './caller';
import { byRatingRow, closedMark, place, ratingOf, stars, str } from './clinicRow';
import { nearInput, nearNote, pastWideRead, radiusInput, sites, WIDE_PAGE, windowNote } from './nearby';
import { pharmacyListOutput, type pharmacyRow } from './outputs';
import { limitInput, offsetInput, pageInput } from './paging';
import { toolCopy } from './summary';

type PharmacyRow = z.infer<typeof pharmacyRow>;

export function toPharmacyRow(p: any): PharmacyRow {
    return {
        name: String(p.name ?? ''),
        slug: str(p.slug),
        url: pageUrl('pharmacy', p.slug),
        city: str(p.city ?? p.town),
        postcode: str(p.postcode),
        distanceMiles: typeof p.distanceMiles === 'number' ? p.distanceMiles : null,
        offersDelivery: Boolean(p.offersDelivery),
        offersCollection: Boolean(p.offersCollection),
        rating: ratingOf(p),
        permanentlyClosed: isPermanentlyClosed(p),
    };
}

export const pharmacyLine = (r: PharmacyRow) =>
    `${r.name}${closedMark(r)}${r.slug ? ` [slug: ${r.slug}]` : ''} — ${place(r)}${stars(r)}${r.offersDelivery ? ' · delivers' : ''}${r.offersCollection ? ' · collection' : ''}${linkLine(r.url)}`;

export const findPharmacies: PublicMcpTool = {
    ...toolCopy('find_pharmacies'),
    inputSchema: {
        query: z.string().max(120).optional().describe('Pharmacy name.'),
        near: nearInput,
        radiusMiles: radiusInput,
        delivers: z.boolean().optional().describe('Delivers only.'),
        collection: z.boolean().optional().describe('Collection only.'),
        minRating: z.enum(['3_plus', '4_plus']).optional().describe('Minimum review average.'),
        sort: z
            .enum(['distance', 'az', 'za', 'city', 'rating'])
            .optional()
            .describe(
                'rating = best reviewed first (average, then review count; unrated last). Default distance with `near`, closest match with `query`, else az.',
            ),
        limit: limitInput,
        offset: offsetInput,
        page: pageInput,
    },
    outputSchema: pharmacyListOutput,
    scopes: ['public'],
    handler: async (
        { query, near, radiusMiles, delivers, collection, minRating, sort, limit = 10, offset = 0, page = 1 },
        ctx,
    ) => {
        const search = query?.trim() || undefined;
        const order = sort ?? (near ? 'distance' : search ? MATCH_SORT : 'az');
        const api = await publicCaller(ctx);
        const res: any = await api.pharmacy.getPagedPharmacies({
            search,
            countryCode: ctx.countryCode ?? 'GB',
            perPage: WIDE_PAGE,
            page,
            // Rating is the directory's own sort over every pharmacy (owner 2026-12-09), not one window of them
            sort: order === 'distance' ? 'az' : order,
            ...(near ? { near, radius: radiusMiles } : {}),
            ...(delivers ? { hasDelivery: true } : {}),
            ...(minRating ? { rating: minRating } : {}),
        });
        let rows = sites(res.items ?? [])
            .map(toPharmacyRow)
            .filter((r) => !collection || r.offersCollection);
        // Near a place the query orders by distance; best rated then re-orders that nearby window
        if (order === 'rating' && near) rows = [...rows].sort(byRatingRow);
        // Re-sorting a window must not lift a closed pharmacy above an open one (utils/permanentlyClosed)
        rows = closedLast(rows);
        const results = rows.slice(offset, offset + limit);
        const note =
            [nearNote(near, res.near), windowNote(Number(res.total ?? 0), page, 'pharmacies')]
                .filter(Boolean)
                .join(' ') || undefined;
        const hint = results.length
            ? 'Raise `limit` (max 25), or narrow with `radiusMiles` or a filter.'
            : near && radiusMiles
              ? `Try a wider \`radiusMiles\`, or \`delivers: true\` without \`near\`.`
              : 'Drop a filter, or try `delivers: true` without `near`.';
        const next = results.length ? '\nNext: get_pharmacy slug=… for delivery prices, or compare_providers.' : '';
        const listed =
            pastWideRead(offset, rows.length, Number(res.total ?? 0), page) ??
            summarise(results.map(pharmacyLine), rows.length, hint, offset);
        return {
            text: `${listed}${note ? `\n${note}` : ''}${next}`,
            structured: {
                results,
                total: rows.length,
                directoryTotal: Number(res.total ?? rows.length),
                page,
                ...(note ? { note } : {}),
            },
        };
    },
};
