import type { PrismaClient } from '@prisma/client';
import { siteCorpusRecords } from '@/server/services/abis/corpusSites';
import { siteEntityRow, siteRecordPrefix } from '@/server/services/abis/site/scope';
import { siteInMcpProgramme } from '@/server/site/mcpProgramme';
import {
    findProgrammeArticles,
    getProgrammeArticle,
    type ProgrammeArticle,
    programmeProviders,
} from '@/server/site/mcpProgrammeArticles';
import { cached, cacheKey } from '@/server/utils/cache';
import type { HostContext } from '@/server/utils/siteHostContext';

/**
 * A business's own MCP server (docs/MCP_PROGRAMME_PLAN.md §9): `https://<its domain>/api/mcp`, answering from its
 * published website and nothing else. Owner, 2026-11-14: "giving a mcp of their own but only with portal data IE a
 * blog mcp … and pages they have … publically, while ours is a lot more powerful of course". The pages are the same
 * projection Abis reads on that website (services/abis/corpusSites.ts), so the two can never disagree; the articles
 * come in full from the programme's own reader (server/site/mcpProgrammeArticles.ts). On while the business is in
 * the programme and its website published, on its own domain; a request anywhere else is a 404. Nothing of any other
 * business is reachable from here by construction: every reader below is keyed to the one site.
 */

export type SiteMcpSite = {
    siteId: string;
    entityType: string;
    entityId: string;
    name: string;
    /** The Findabis directory slug: the records are `site:<kind>/<slug>/…` */
    slug: string;
    /** The website's own domain, as the request named it */
    host: string;
    kind: 'clinic' | 'pharmacy';
};

/** The longest business name the server will repeat */
export const SITE_NAME_MAX = 100;

/**
 * The business's name as the handshake, titles and descriptions repeat it: one line, no control, bidi or zero-width
 * characters, at most SITE_NAME_MAX long. The business types it, and those places read as the server's own words,
 * so a name with line breaks could otherwise pose as instructions (audit 2026-12-09).
 */
export function plainSiteName(raw: string): string {
    const flat = raw
        .normalize('NFKC')
        // Control (Cc) and format (Cf: zero-width, bidi, BOM) characters, and the two Unicode line breaks
        .replace(/[\p{Cc}\p{Cf}\u2028\u2029]/gu, ' ')
        .replace(/\s+/g, ' ')
        .trim();
    const cut = flat.length > SITE_NAME_MAX ? `${flat.slice(0, SITE_NAME_MAX - 1).trimEnd()}…` : flat;
    return cut || 'This business';
}

/** How long a host's answer (its site, or none) is kept: a GET from anywhere costs no queries meanwhile */
const SITE_TTL_MS = 60_000;

/**
 * The site a host names, when its business is in the programme AND is one the Findabis MCP shares — listed in the
 * directory, its own domain live (`programmeProviders`, the same preconditions as the Findabis half) — so the articles
 * its pages name are the ones `read_article` can open. Null otherwise: the route answers 404
 */
export async function siteMcpSiteOf(db: PrismaClient, context: HostContext): Promise<SiteMcpSite | null> {
    if (context.kind !== 'customer-site' || !context.entity || !context.siteId) return null;
    const { entityType, entityId } = context.entity;
    const siteId = context.siteId;
    if (entityType !== 'CLINIC' && entityType !== 'PHARMACY') return null;
    const { site } = await cached(cacheKey('siteMcpSite', { host: context.host, siteId }), SITE_TTL_MS, async () => {
        if (!(await siteInMcpProgramme(db, siteId))) return { site: null };
        if (!(await programmeProviders(db)).has(`${entityType}:${entityId}`)) return { site: null };
        const row = await siteEntityRow(db, entityType, entityId);
        if (!row) return { site: null };
        const found: SiteMcpSite = {
            siteId,
            entityType,
            entityId,
            name: plainSiteName(row.name),
            slug: row.slug,
            host: context.host,
            kind: entityType === 'CLINIC' ? 'clinic' : 'pharmacy',
        };
        return { site: found };
    });
    return site;
}

export type SitePageKind = 'page' | 'services' | 'faqs' | 'contact' | 'team';
export type SitePageRecord = { slug: string; kind: SitePageKind; title: string; url: string; text: string };
export type SiteArticleRecord = { slug: string; title: string; url: string; text: string };
export type SiteKnowledge = { pages: SitePageRecord[]; articles: SiteArticleRecord[] };

const KNOWLEDGE_TTL_MS = 5 * 60_000;
const SECTIONS: readonly SitePageKind[] = ['services', 'faqs', 'contact', 'team'];

/** What a record's id says after `site:<kind>/<slug>/`: a page, a section of the website, or an article */
function classify(rest: string): { kind: SitePageKind | 'article'; slug: string } | null {
    if (rest.startsWith('page/')) return { kind: 'page', slug: rest.slice('page/'.length) };
    if (rest.startsWith('article/')) return { kind: 'article', slug: rest.slice('article/'.length) };
    return (SECTIONS as readonly string[]).includes(rest) ? { kind: rest as SitePageKind, slug: rest } : null;
}

/**
 * A page the business wrote may take a section's name (a page called "services"): the section then reads as
 * `section-services`, so each slug list_pages gives opens one record (audit 2026-12-09).
 */
export function distinctSlugs(pages: SitePageRecord[]): SitePageRecord[] {
    const pageSlugs = new Set(pages.filter((p) => p.kind === 'page').map((p) => p.slug));
    return pages.map((p) => (p.kind !== 'page' && pageSlugs.has(p.slug) ? { ...p, slug: `section-${p.slug}` } : p));
}

async function buildKnowledge(db: PrismaClient, site: SiteMcpSite): Promise<SiteKnowledge> {
    const prefix = siteRecordPrefix(site.entityType, site.slug);
    const records = await siteCorpusRecords(
        db,
        { id: site.siteId, entityType: site.entityType, entityId: site.entityId, assistant: true },
        site.name,
        site.slug,
    );
    const absolute = (url: string) => (/^https?:\/\//.test(url) ? url : `https://${site.host}${url}`);
    const pages: SitePageRecord[] = [];
    const articles: SiteArticleRecord[] = [];
    for (const record of records) {
        const what = classify(record.id.slice(prefix.length));
        if (!what) continue;
        const row = { slug: what.slug, title: record.title, url: absolute(record.url), text: record.text };
        if (what.kind === 'article') articles.push(row);
        else pages.push({ ...row, kind: what.kind });
    }
    return { pages: distinctSlugs(pages), articles };
}

/** The website as text, a few minutes at a time: rendering every page is the costly part */
export const siteKnowledge = (db: PrismaClient, site: SiteMcpSite): Promise<SiteKnowledge> =>
    cached(cacheKey('siteMcp', site.siteId), KNOWLEDGE_TTL_MS, () => buildKnowledge(db, site));

export type SiteSearchHit = { kind: SitePageKind | 'article'; title: string; url: string; snippet: string };

const SNIPPET = 220;

function snippetAround(text: string, at: number): string {
    if (at < 0) return text.slice(0, SNIPPET).trim();
    const start = Math.max(0, at - SNIPPET / 3);
    const piece = text
        .slice(start, start + SNIPPET)
        .replace(/\s+/g, ' ')
        .trim();
    return `${start > 0 ? '…' : ''}${piece}${start + SNIPPET < text.length ? '…' : ''}`;
}

/** Plain word matching over the website's text: a title hit counts three, a text hit one; the best few, with a snippet */
export function searchKnowledge(knowledge: SiteKnowledge, query: string, limit = 5): SiteSearchHit[] {
    const terms = [...new Set(query.toLowerCase().split(/[^\p{L}\p{N}]+/u))].filter((t) => t.length >= 3);
    if (!terms.length) return [];
    const rows = [
        ...knowledge.pages.map((p) => ({
            kind: p.kind as SitePageKind | 'article',
            title: p.title,
            url: p.url,
            text: p.text,
        })),
        ...knowledge.articles.map((a) => ({ kind: 'article' as const, title: a.title, url: a.url, text: a.text })),
    ];
    return rows
        .map((row) => {
            const title = row.title.toLowerCase();
            const text = row.text.toLowerCase();
            let score = 0;
            let first = -1;
            for (const term of terms) {
                if (title.includes(term)) score += 3;
                const at = text.indexOf(term);
                if (at >= 0) {
                    score += 1;
                    if (first < 0 || at < first) first = at;
                }
            }
            return { kind: row.kind, title: row.title, url: row.url, snippet: snippetAround(row.text, first), score };
        })
        .filter((hit) => hit.score > 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, limit)
        .map(({ score: _score, ...hit }) => hit);
}

const only = (site: SiteMcpSite) => ({ entityType: site.entityType, entityId: site.entityId });

/** This business's shared articles, newest first, in full (the programme's reader: live domain, listed, not hidden) */
export const listSiteArticles = (
    db: PrismaClient,
    site: SiteMcpSite,
    query: { query?: string; limit: number; offset: number },
): Promise<{ articles: ProgrammeArticle[]; total: number }> =>
    findProgrammeArticles(db, { ...query, only: only(site) });

/** One of this business's shared articles; another business's slug is "not found", never its article */
export async function readSiteArticle(
    db: PrismaClient,
    site: SiteMcpSite,
    slug: string,
): Promise<ProgrammeArticle | null> {
    const article = await getProgrammeArticle(db, slug);
    if (!article) return null;
    const theirs = article.provider.entityType === site.entityType && article.provider.entityId === site.entityId;
    return theirs ? article : null;
}

/** The llms.txt line of a site that has its own MCP; '' for every other site, so its file is unchanged */
export async function llmsSiteMcpSection(db: PrismaClient, context: HostContext): Promise<string> {
    const site = await siteMcpSiteOf(db, context);
    if (!site) return '';
    return `\n## MCP\n\nThis website has its own MCP server for AI assistants, read-only: its pages, articles, contact details and opening hours. Endpoint: https://${site.host}/api/mcp (streamable HTTP, POST; no sign-in; GET the same URL for a description). The whole UK directory is the Findabis MCP.\n`;
}
