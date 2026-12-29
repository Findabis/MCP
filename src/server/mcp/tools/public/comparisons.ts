import { z } from 'zod';
import { siteUrl } from '@/server/mcp/links';
import { McpToolError, type PublicMcpTool, summarise } from '@/server/mcp/registry';
import {
    COMPARE_NOTE,
    type ComparedKind,
    comparedKind,
    comparedKindInput,
    compareHubUrl,
    listingOf,
    PRODUCTS_LINE,
    pickerUrl,
} from './compareKinds';
import { slugInput } from './listing';
import { limitInput, offsetInput } from './paging';
import { toolCopy } from './summary';

/**
 * Which comparisons are worth opening: the listings nearest to one, or a kind's nearest pairs (the pairs its picker
 * offers and search engines index, `engine.nearestPairs`). "Nearest" is likeness in the facts each states, so two
 * listings that can be set like for like, never a ranking. Each row carries both slugs, ready for compare_listings.
 */
const named = z.object({ name: z.string(), slug: z.string() });

const outputSchema = {
    kind: comparedKindInput,
    results: z.array(
        z.object({
            title: z.string(),
            url: z.string().url().describe('The comparison page'),
            summary: z.string(),
            a: named,
            b: named,
        }),
    ),
    total: z.number().int(),
    listings: z.number().int().describe('How many listings of this kind can be compared'),
    chooseUrl: z.string().url().describe('The page where any two are chosen'),
    allComparisonsUrl: z.string().url(),
    note: z.string(),
};

type Input = { kind: ComparedKind; slug?: string; limit?: number; offset?: number };

export const findComparisons: PublicMcpTool = {
    ...toolCopy('find_comparisons'),
    inputSchema: {
        kind: comparedKindInput,
        slug: slugInput.optional().describe('One listing: what is it best set beside? Omit for the kind’s own pairs.'),
        limit: limitInput,
        offset: offsetInput,
    },
    outputSchema,
    scopes: ['public'],
    handler: async ({ kind, slug, limit, offset }: Input) => {
        const bound = await comparedKind(kind);
        const key = slug?.toLowerCase();
        if (key && !listingOf(bound, key))
            throw new McpToolError(`No ${kind} with the slug ${key}. Slugs come from search_directory.`);
        // A listing with no slug has no address of its own to hand on: its key is its row id
        const pairs = bound.suggest(key).filter((pair) => pair.a.key !== pair.a.id && pair.b.key !== pair.b.id);
        const skip = offset ?? 0;
        const results = pairs.slice(skip, skip + (limit ?? 10)).flatMap((pair) => {
            const url = siteUrl(pair.link.href);
            return url
                ? [
                      {
                          title: pair.link.title,
                          url,
                          summary: pair.link.line,
                          a: { name: pair.a.name, slug: pair.a.key },
                          b: { name: pair.b.name, slug: pair.b.key },
                      },
                  ]
                : [];
        });
        const chooseUrl = pickerUrl(kind);
        const hint = key
            ? `Nothing on Findabis is close enough to set beside it yet. Any two can be chosen at ${chooseUrl}.`
            : `No pairs to suggest yet. Any two can be chosen at ${chooseUrl}.`;
        const rows = results.map((r) => `${r.title} — ${r.summary} [slugs: ${r.a.slug}, ${r.b.slug}]\n  ${r.url}`);
        const text = [
            summarise(rows, pairs.length, 'Pass a slug to see what one listing is set beside.', skip),
            results.length ? 'Read one with compare_listings (kind, a, b).' : null,
            kind === 'strain' || kind === 'brand' ? PRODUCTS_LINE : null,
            COMPARE_NOTE,
        ]
            .filter(Boolean)
            .join('\n\n');
        return {
            text: results.length || skip ? text : `${hint}\n\n${COMPARE_NOTE}`,
            structured: {
                kind,
                results,
                total: pairs.length,
                listings: bound.count,
                chooseUrl,
                allComparisonsUrl: compareHubUrl(),
                note: COMPARE_NOTE,
            },
        };
    },
};
