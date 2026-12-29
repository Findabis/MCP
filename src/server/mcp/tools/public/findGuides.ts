import { z } from 'zod';
import { toolsNotReady } from '@/server/guides/toolReadiness';
import { type PublicMcpTool, summarise } from '@/server/mcp/registry';
import { absoluteUrl } from '@/utils/jsonLd/shared';
import { type GuideRow, guideRows } from './guidePages';
import { limitInput, offsetInput } from './paging';
import { toolCopy } from './summary';

/**
 * Where on Findabis a person can read up or do a job themselves: the guides (`/guides`) and the tools (`/tools`).
 * It answers "is there a calculator for…", "how do I ask for my records", "where are clinic fees compared" with a
 * page to open. A tool on the website runs in the visitor's own browser on what they type; this server never sees or
 * runs it, so the answer is the page's address and what the person leaves with, never a result.
 */
const TYPES = ['guide', 'tool'] as const;

const NOTE =
    'These are pages on findabis.com for the person to open. A tool does sums or writes a letter in their own browser: nothing typed is stored or sent, and it never suggests an amount, a strength or a product. A tool for verified patients opens once they are signed in.';

const outputSchema = {
    results: z.array(
        z.object({
            type: z.enum(TYPES),
            kind: z
                .string()
                .describe('Guide, Calculator, Planner, Checklist, Finder, Sheet, Letter, Converter, Summary'),
            title: z.string(),
            summary: z.string(),
            url: z.string().url(),
            audience: z.enum(['everyone', 'verified patients']),
            gives: z.array(z.string()).describe('What the person leaves with'),
            answeredBy: z.string().nullable().describe('The tool on this server with the same facts as data'),
        }),
    ),
    total: z.number().int(),
    guidesUrl: z.string().url(),
    toolsUrl: z.string().url(),
    note: z.string(),
};

/** Every word of the query somewhere in the page's name, kind or words */
function matches(row: GuideRow, query: string | undefined): boolean {
    const words = query?.toLowerCase().split(/\s+/).filter(Boolean) ?? [];
    if (!words.length) return true;
    const text = [row.title, row.kind, row.summary, ...row.gives].join(' ').toLowerCase();
    return words.every((word) => text.includes(word));
}

type Input = { query?: string; type?: (typeof TYPES)[number]; limit?: number; offset?: number };

export const findGuides: PublicMcpTool = {
    ...toolCopy('find_guides'),
    inputSchema: {
        query: z.string().trim().min(2).max(80).optional().describe('Words to match, e.g. "letter" or "fees".'),
        type: z.enum(TYPES).optional().describe('Only guides (pages to read) or only tools (pages that do a job).'),
        limit: limitInput,
        offset: offsetInput,
    },
    outputSchema,
    scopes: ['public'],
    handler: async ({ query, type, limit, offset }: Input) => {
        // A failed read hides nothing: the page has its own empty state (server/guides/toolReadiness)
        const notReady = await toolsNotReady().catch(() => new Set<string>());
        const kept = guideRows(notReady).filter((row) => (!type || row.type === type) && matches(row, query));
        const skip = offset ?? 0;
        const results = kept.slice(skip, skip + (limit ?? 10)).map(({ path, ...row }) => ({
            ...row,
            url: absoluteUrl(path),
        }));
        const rows = results.map(
            (r) =>
                `${r.title} (${r.kind}${r.audience === 'everyone' ? '' : ', verified patients'}) — ${r.summary}${r.answeredBy ? ` [same facts as data: ${r.answeredBy}]` : ''}\n  ${r.url}`,
        );
        const text = `${summarise(rows, kept.length, 'Try fewer words, or leave `query` out to list them all.', skip)}\n\n${NOTE}`;
        return {
            text,
            structured: {
                results,
                total: kept.length,
                guidesUrl: absoluteUrl('/guides'),
                toolsUrl: absoluteUrl('/tools'),
                note: NOTE,
            },
        };
    },
};
