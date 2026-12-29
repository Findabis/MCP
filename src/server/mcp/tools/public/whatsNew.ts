import { z } from 'zod';
import type { PublicMcpTool } from '@/server/mcp/registry';
import { summarise } from '@/server/mcp/registry';
import { BASE, buildSitemapSection, type SitemapSection } from '@/server/utils/platformSitemap';
import { eventPages } from '@/server/utils/platformSitemap/events';
import { limitInput, offsetInput } from './paging';
import { toolCopy } from './summary';

/**
 * Pages added or changed lately (docs/MCP_BUSINESS_PLAN.md round 2), read from the sitemap — the one list of what is
 * public on findabis.com, with the date each page last changed. So this tool can never name a page the site does not
 * serve to everyone, and it holds nothing a crawler does not already read.
 *
 * It says which pages changed and when, never what changed: the sitemap does not know. A model follows up with the
 * get_ tool for the slug. Each section is kept for ten minutes, so a busy caller costs the database one read of a
 * section, not one per call. Events have no section of their own (they sit among the sitemap's pages), so theirs is
 * the sitemap's own event list: only events still to come, dated the day their facts were last read or changed.
 */

const KINDS = ['clinic', 'pharmacy', 'product', 'strain', 'brand', 'supplier', 'creator', 'article', 'event'] as const;
type Kind = (typeof KINDS)[number];

type Entries = Awaited<ReturnType<typeof buildSitemapSection>>;
const SECTION: Record<Kind, { section?: SitemapSection; read?: () => Promise<Entries>; path: string; reader: string }> =
    {
        clinic: { section: 'clinics', path: 'clinics', reader: 'get_clinic' },
        pharmacy: { section: 'pharmacies', path: 'pharmacies', reader: 'get_pharmacy' },
        product: { section: 'products', path: 'products', reader: 'get_product' },
        strain: { section: 'strains', path: 'strains', reader: 'get_strain' },
        brand: { section: 'brands', path: 'brands', reader: 'get_brand' },
        supplier: { section: 'suppliers', path: 'suppliers', reader: 'get_supplier' },
        creator: { section: 'creators', path: 'creators', reader: 'get_creator' },
        article: { section: 'blog', path: 'blog', reader: 'get_article' },
        event: { read: () => eventPages(), path: 'events', reader: 'get_event' },
    };

const TTL_MS = 10 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
/** A page with no slug is served at its row id: never handed out (server/mcp/links.ts) */
const ID_SHAPED = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Change = { kind: Kind; slug: string; url: string; changed: string };

const kept = new Map<Kind, { at: number; rows: Change[] }>();

/** One kind's pages with a slug and a date, newest change first */
async function changesOf(kind: Kind, now: number): Promise<Change[]> {
    const hit = kept.get(kind);
    if (hit && now - hit.at < TTL_MS) return hit.rows;
    const { section, read, path } = SECTION[kind];
    const prefix = `${BASE}/${path}/`;
    const entries = read ? await read() : section ? await buildSitemapSection(section) : [];
    const rows = entries
        .flatMap((entry): Change[] => {
            if (!entry.url.startsWith(prefix) || !entry.lastModified) return [];
            const slug = decodeURIComponent(entry.url.slice(prefix.length));
            if (!slug || slug.includes('/') || ID_SHAPED.test(slug)) return [];
            const changed = new Date(entry.lastModified);
            if (Number.isNaN(changed.getTime())) return [];
            return [{ kind, slug, url: entry.url, changed: changed.toISOString() }];
        })
        .sort((a, b) => b.changed.localeCompare(a.changed) || a.url.localeCompare(b.url));
    kept.set(kind, { at: now, rows });
    return rows;
}

/** For tests: forget what was kept */
export const forgetWhatsNew = () => kept.clear();

const outputSchema = {
    since: z.string().describe('ISO date the window starts'),
    results: z.array(
        z.object({
            kind: z.enum(KINDS),
            slug: z.string(),
            url: z.string(),
            changed: z.string().describe('ISO 8601: when the page last changed'),
        }),
    ),
    total: z.number().int(),
    byKind: z.array(z.object({ kind: z.enum(KINDS), count: z.number().int() })),
    note: z.string(),
};

const NOTE =
    'Pages added or changed in the window, newest first, from the public sitemap. It says that a page changed, not what changed: read it with the get_ tool for its kind.';

export const whatsNew: PublicMcpTool = {
    ...toolCopy('whats_new'),
    inputSchema: {
        days: z.number().int().min(1).max(30).optional().describe('How far back, 1-30 days. Default 7.'),
        kind: z.enum(KINDS).optional().describe('Only this kind of page.'),
        limit: limitInput,
        offset: offsetInput,
    },
    outputSchema,
    scopes: ['public'],
    handler: async ({ days, kind, limit, offset }) => {
        const now = Date.now();
        const since = new Date(now - (days ?? 7) * DAY_MS);
        const kinds: readonly Kind[] = kind ? [kind as Kind] : KINDS;
        // One section failing (a slow query) never fails the tool: that kind is simply absent
        const read = await Promise.all(kinds.map((k) => changesOf(k, now).catch((): Change[] => [])));
        const sinceIso = since.toISOString();
        const all = read
            .flat()
            .filter((row) => row.changed >= sinceIso)
            .sort((a, b) => b.changed.localeCompare(a.changed) || a.url.localeCompare(b.url));
        const start = offset ?? 0;
        const results = all.slice(start, start + (limit ?? 10));
        const byKind = kinds
            .map((k) => ({ kind: k, count: all.filter((row) => row.kind === k).length }))
            .filter((row) => row.count > 0);
        const lines = results.map(
            (r) => `${r.changed.slice(0, 10)} · ${r.kind} · ${r.slug} (${SECTION[r.kind].reader})\n  ${r.url}`,
        );
        const counts = byKind.map((b) => `${b.count} ${b.kind}`).join(', ');
        const hint = 'Widen `days` (max 30) or drop `kind`.';
        const text = [
            `Since ${sinceIso.slice(0, 10)}: ${all.length} page${all.length === 1 ? '' : 's'} added or changed${counts ? ` (${counts})` : ''}.`,
            summarise(lines, all.length, hint, start),
            NOTE,
        ].join('\n');
        return { text, structured: { since: sinceIso, results, total: all.length, byKind, note: NOTE } };
    },
};
