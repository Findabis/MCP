import { z } from 'zod';
import { siteUrl } from '@/server/mcp/links';
import { McpToolError, type PublicMcpTool } from '@/server/mcp/registry';
import type { BoundKind, PairPage } from '@/server/services/compare/types';
import type { CompareSection, CompareSide } from '@/utils/compare/types';
import {
    anonymousReader,
    COMPARE_NOTE,
    type ComparedKind,
    comparedKind,
    comparedKindInput,
    listingOf,
} from './compareKinds';
import { slugInput } from './listing';
import { toolCopy } from './summary';

/**
 * One comparison page as data: two clinics, pharmacies, strains, brands or suppliers, exactly as
 * `/<kind>/compare/<a>-vs-<b>` states them (docs/COMPARE_PLAN.md). The page and this tool read the same view
 * (`BoundKind.pair`), so neither can say what the other does not. Facts only: the page names no winner, and neither
 * does this.
 */
const QUESTIONS = 5;
const OTHERS = 6;

const side = z.object({
    name: z.string(),
    slug: z.string(),
    url: z.string().url().nullable().describe("The listing's own Findabis page"),
    summary: z.string().nullable(),
    rating: z.string().nullable().describe('Findabis reviews, where the listing has some'),
    highlights: z.array(z.object({ label: z.string(), value: z.string() })),
});
const section = z.object({
    title: z.string(),
    rows: z.array(z.object({ fact: z.string(), a: z.string(), b: z.string() })).describe('"–" = not stated'),
    empty: z.string().nullable().describe('Said in place of the rows when neither side states any of it'),
    notes: z.array(z.string()).describe('Where the figures come from'),
});

const outputSchema = {
    kind: comparedKindInput,
    title: z.string(),
    url: z.string().url().describe('The comparison page, to cite'),
    a: side,
    b: side,
    differences: z.array(z.string()).describe('The difference in short: sentences of fact'),
    basis: z.string().describe('What the differences are worked out from'),
    sections: z.array(section),
    questions: z.array(z.object({ question: z.string(), answer: z.string() })),
    otherComparisons: z.array(
        z.object({ title: z.string(), url: z.string().url(), summary: z.string(), slugs: z.array(z.string()) }),
    ),
    method: z.string().describe('How Findabis compares this kind'),
    updatedOn: z.string().nullable().describe('The newest change to either listing, YYYY-MM-DD'),
    note: z.string(),
};

const toSide = (s: CompareSide) => ({
    name: s.name,
    slug: s.key,
    url: siteUrl(s.href),
    summary: s.line,
    rating: s.rating,
    highlights: s.figures.map(({ label, value }) => ({ label, value })),
});

const toSection = (s: CompareSection) => ({
    title: s.title,
    rows: s.rows.map((row) => ({ fact: row.label, a: row.a.text, b: row.b.text })),
    empty: s.rows.length ? null : s.empty,
    notes: s.notes.map((note) => note.text),
});

/**
 * Each side's own nearest, in turn: the page's "Compare with other …", read from `suggest` because it names both
 * listings. A listing with no slug is addressed by its row id, so a pair with one is left out here.
 */
function othersOf(bound: BoundKind, x: string, y: string) {
    const [first, second] = [bound.suggest(x), bound.suggest(y)];
    const seen = new Set<string>();
    const out: { title: string; url: string; summary: string; slugs: string[] }[] = [];
    for (let i = 0; i < Math.max(first.length, second.length) && out.length < OTHERS; i++)
        for (const pair of [first[i], second[i]]) {
            if (!pair || pair.a.key === pair.a.id || pair.b.key === pair.b.id) continue;
            const slugs = [pair.a.key, pair.b.key];
            const url = siteUrl(pair.link.href);
            if (!url || seen.has(url) || (slugs.includes(x) && slugs.includes(y))) continue;
            seen.add(url);
            if (out.length < OTHERS) out.push({ title: pair.link.title, url, summary: pair.link.line, slugs });
        }
    return out;
}

function render(page: PairPage, out: { url: string; sections: ReturnType<typeof toSection>[] }): string {
    const tables = out.sections.map((s) =>
        [
            `${s.title} (${page.a.name} | ${page.b.name})`,
            ...(s.rows.length ? s.rows.map((r) => `  ${r.fact}: ${r.a} | ${r.b}`) : [`  ${s.empty ?? 'Not stated.'}`]),
        ].join('\n'),
    );
    return [
        `${page.heading}\n  ${out.url}`,
        page.differences.length
            ? `The difference in short (${page.basis}):\n${page.differences.map((d) => `- ${d}`).join('\n')}`
            : null,
        ...tables,
        COMPARE_NOTE,
    ]
        .filter(Boolean)
        .join('\n\n');
}

export const compareListings: PublicMcpTool = {
    ...toolCopy('compare_listings'),
    inputSchema: {
        kind: comparedKindInput,
        a: slugInput.describe('First slug.'),
        b: slugInput.describe('Second slug, of the same kind.'),
    },
    outputSchema,
    scopes: ['public'],
    handler: async ({ kind, a, b }: { kind: ComparedKind; a: string; b: string }) => {
        const bound = await comparedKind(kind);
        const [x, y] = [a.toLowerCase(), b.toLowerCase()];
        const missing = [x, y].filter((slug) => !listingOf(bound, slug));
        if (missing.length)
            throw new McpToolError(
                `No ${kind} with the slug ${missing.join(' or ')}. Slugs come from search_directory or the find_ tools.`,
            );
        const path = bound.pathFor(x, y);
        if ('error' in path) throw new McpToolError(path.error);
        const page = await bound.pair(path.path.slice(path.path.lastIndexOf('/') + 1), anonymousReader());
        // `held` is the patients-only page: no open kind gives it, and if one ever did its facts are not ours to hand on
        if (!page || page.held) throw new McpToolError('That comparison is not open to read here.');
        const url = siteUrl(page.path) ?? '';
        const sections = page.sections.map(toSection);
        const structured = {
            kind,
            title: page.heading,
            url,
            a: toSide(page.a),
            b: toSide(page.b),
            differences: page.differences,
            basis: page.basis,
            sections,
            questions: page.questions.slice(0, QUESTIONS).map(({ question, answer }) => ({ question, answer })),
            otherComparisons: othersOf(bound, x, y),
            method: page.method.text,
            updatedOn: page.updatedAt?.slice(0, 10) ?? null,
            note: COMPARE_NOTE,
        };
        return { text: render(page, { url, sections }), structured };
    },
};
