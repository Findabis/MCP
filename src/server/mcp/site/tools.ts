import type { PrismaClient } from '@prisma/client';
import { z } from 'zod';
import type { ProgrammeArticle } from '@/server/site/mcpProgrammeArticles';
import { plainText } from '@/utils/jsonLd/shared';
import { McpToolError, type PublicMcpTool, summarise } from '../registry';
import {
    listSiteArticles,
    readSiteArticle,
    type SiteKnowledge,
    type SiteMcpSite,
    searchKnowledge,
    siteKnowledge,
} from './data';

/**
 * The six tools of a business's own MCP (data.ts): read-only, typed, and closed to this one website. Nothing here
 * takes a health answer, a name or an id of a person — the inputs are a slug, a query and a page offset. Every
 * answer carries the page URL on the business's own domain, so a model can cite it.
 */

/** Where the tools read from; the server hands in the database-bound readers, a test hands in fixtures */
export type SiteMcpDeps = {
    knowledge: () => Promise<SiteKnowledge>;
    articles: (query: {
        query?: string;
        limit: number;
        offset: number;
    }) => Promise<{ articles: ProgrammeArticle[]; total: number }>;
    article: (slug: string) => Promise<ProgrammeArticle | null>;
};

export const siteMcpDeps = (db: PrismaClient, site: SiteMcpSite): SiteMcpDeps => ({
    knowledge: () => siteKnowledge(db, site),
    articles: (query) => listSiteArticles(db, site, query),
    article: (slug) => readSiteArticle(db, site, slug),
});

const pageRow = z.object({
    slug: z.string().describe('What read_page takes'),
    kind: z.enum(['page', 'services', 'faqs', 'contact', 'team']),
    title: z.string(),
    url: z.string().url().describe("The page on the business's own website: cite this"),
});

const articleRow = z.object({
    slug: z.string().describe('What read_article takes'),
    title: z.string(),
    url: z.string().url().describe("The article's page on the business's own website: cite this"),
    excerpt: z.string().nullable(),
    publishedAt: z.string().nullable().describe('ISO date the article went live'),
});

/** The body is capped: a model needs the substance and the link, not a long page in its context */
const BODY_LIMIT = 6000;
const isoDate = (v: Date | null) => (v ? v.toISOString().slice(0, 10) : null);

const toArticleRow = (a: ProgrammeArticle): z.infer<typeof articleRow> => ({
    slug: a.slug,
    title: a.title,
    url: a.url,
    excerpt: plainText(a.excerpt, 240) || null,
    publishedAt: isoDate(a.publishedAt),
});

const capped = (text: string) => {
    const truncated = text.length > BODY_LIMIT;
    return { body: truncated ? `${text.slice(0, BODY_LIMIT).trimEnd()}…` : text, truncated };
};

export function siteMcpTools(site: SiteMcpSite, deps: SiteMcpDeps): PublicMcpTool[] {
    const website = `https://${site.host}`;
    const scopes: PublicMcpTool['scopes'] = ['public'];
    return [
        {
            name: 'about',
            title: `About ${site.name}`,
            description: `Who ${site.name} is (a UK medical cannabis ${site.kind}), its website, the pages it has and how to reach it. Start here. Nothing about any other business.`,
            inputSchema: {},
            outputSchema: {
                name: z.string(),
                kind: z.enum(['clinic', 'pharmacy']),
                website: z.string().url(),
                pages: z.array(pageRow),
                articles: z.number().int().describe('How many articles list_articles can return'),
                contact: z
                    .string()
                    .nullable()
                    .describe('Address, phone, email and opening hours as the website gives them'),
            },
            scopes,
            handler: async () => {
                const [knowledge, articles] = await Promise.all([
                    deps.knowledge(),
                    deps.articles({ limit: 1, offset: 0 }),
                ]);
                const contact = knowledge.pages.find((p) => p.kind === 'contact')?.text ?? null;
                const pages = knowledge.pages.map(({ text: _text, ...row }) => row);
                const text = [
                    `${site.name} is a UK medical cannabis ${site.kind}. Website: ${website}.`,
                    `Pages (${pages.length}): ${pages.map((p) => `${p.title} <${p.url}>`).join('; ')}.`,
                    `Articles: ${articles.total}.`,
                    contact ? `\n${contact}` : 'No contact details are published.',
                ].join('\n');
                return {
                    text,
                    structured: { name: site.name, kind: site.kind, website, pages, articles: articles.total, contact },
                };
            },
        },
        {
            name: 'list_pages',
            title: 'List the pages',
            description: `Every page of ${site.name}'s website with its slug for read_page: the home page, services and fees, questions and answers, contact and opening hours, the team, and the pages the business wrote itself.`,
            inputSchema: {},
            outputSchema: { pages: z.array(pageRow) },
            scopes,
            handler: async () => {
                const knowledge = await deps.knowledge();
                const pages = knowledge.pages.map(({ text: _text, ...row }) => row);
                const lines = pages.map((p) => `${p.slug} — ${p.title}\n  ${p.url}`);
                return { text: summarise(lines, pages.length, 'read_page takes a slug.'), structured: { pages } };
            },
        },
        {
            name: 'read_page',
            title: 'Read a page',
            description: `One page of ${site.name}'s website as plain text, by the slug list_pages gives (home, services, faqs, contact, team, or the page's own slug).`,
            inputSchema: { slug: z.string().min(1).max(200).describe('From list_pages') },
            outputSchema: { slug: z.string(), title: z.string(), url: z.string().url(), text: z.string() },
            scopes,
            handler: async ({ slug }: { slug: string }) => {
                const knowledge = await deps.knowledge();
                const wanted =
                    slug
                        .trim()
                        .toLowerCase()
                        .replace(/^\/+|\/+$/g, '') || 'home';
                const page =
                    knowledge.pages.find((p) => p.slug === wanted) ??
                    knowledge.pages.find((p) => p.url.endsWith(`/${wanted}`));
                if (!page) throw new McpToolError(`no page "${slug}" on this website — list_pages names them`);
                // Field by field: the knowledge row carries more than this tool advertises (runPublicTool is strict)
                const structured = { slug: page.slug, title: page.title, url: page.url, text: page.text };
                return { text: `${page.title}\n${page.url}\n\n${page.text}`, structured };
            },
        },
        {
            name: 'list_articles',
            title: 'List the articles',
            description: `What ${site.name} writes on its own blog, newest first, with the slug read_article takes. \`query\` narrows by words in the title, summary or text.`,
            inputSchema: {
                query: z.string().max(200).optional(),
                limit: z.number().int().min(1).max(25).optional().describe('Default 10'),
                offset: z.number().int().min(0).optional(),
            },
            outputSchema: { articles: z.array(articleRow), total: z.number().int() },
            scopes,
            handler: async ({ query, limit = 10, offset = 0 }: { query?: string; limit?: number; offset?: number }) => {
                const res = await deps.articles({ query: query?.trim() || undefined, limit, offset });
                const articles = res.articles.map(toArticleRow);
                const lines = articles.map(
                    (a) => `${a.title}${a.publishedAt ? ` (${a.publishedAt})` : ''}\n  ${a.url}`,
                );
                return {
                    text: summarise(lines, res.total, 'Narrow with `query`.', offset),
                    structured: { articles, total: res.total },
                };
            },
        },
        {
            name: 'read_article',
            title: 'Read an article',
            description: `One of ${site.name}'s articles in full, by its slug from list_articles. Cite its URL.`,
            inputSchema: { slug: z.string().min(1).max(200).describe('From list_articles') },
            outputSchema: {
                ...articleRow.shape,
                body: z
                    .string()
                    .describe(`The article as plain text, at most ${BODY_LIMIT} characters; the page has the rest`),
                truncated: z.boolean(),
            },
            scopes,
            handler: async ({ slug }: { slug: string }) => {
                const article = await deps.article(slug.trim());
                if (!article) throw new McpToolError(`no article "${slug}" on this website — list_articles names them`);
                const { body, truncated } = capped(plainText(article.content, Number.MAX_SAFE_INTEGER) ?? '');
                const row = toArticleRow(article);
                const text = `${row.title}${row.publishedAt ? ` (${row.publishedAt})` : ''}\n${row.url}\n\n${body}${truncated ? '\n\n(The page has the rest.)' : ''}`;
                return { text, structured: { ...row, body, truncated } };
            },
        },
        {
            name: 'search',
            title: 'Search the website',
            description: `The words a question uses, across every page and article of ${site.name}'s website. Each match carries its page URL; read_page or read_article for the whole of it.`,
            inputSchema: {
                query: z.string().min(2).max(200),
                limit: z.number().int().min(1).max(10).optional().describe('Default 5'),
            },
            outputSchema: {
                results: z.array(
                    z.object({
                        kind: z.enum(['page', 'services', 'faqs', 'contact', 'team', 'article']),
                        title: z.string(),
                        url: z.string().url(),
                        snippet: z.string(),
                    }),
                ),
            },
            scopes,
            handler: async ({ query, limit = 5 }: { query: string; limit?: number }) => {
                const results = searchKnowledge(await deps.knowledge(), query, limit);
                const lines = results.map((r) => `${r.title}\n  ${r.url}\n  ${r.snippet}`);
                return {
                    text: summarise(lines, results.length, 'Try other words, or list_pages.'),
                    structured: { results },
                };
            },
        },
    ];
}
