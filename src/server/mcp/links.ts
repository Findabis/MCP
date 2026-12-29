import { absoluteUrl } from '@/utils/jsonLd/shared';
import { LISTING_SECTIONS, type ListingKind } from '@/utils/listingSections';

/**
 * Links the public MCP hands a model. Absolute and canonical — built from
 * `BASE`, the same origin llms.txt, the sitemap and JSON-LD use — because a
 * model quotes them to a person, and `findabis.com/x` without a scheme is
 * not a link in most chat clients.
 *
 * Always the slug, never the row id: an id URL is not the canonical page and
 * leaks an identifier the tools otherwise never show. No slug, no link.
 */
export type { ListingKind };

/** The kinds a client can attach by URI, `findabis://<kind>/{slug}` (server/mcp/templates) — the get_ tools' kinds */
export const TEMPLATE_KINDS = [
    'clinic',
    'pharmacy',
    'product',
    'strain',
    'brand',
    'supplier',
    'creator',
] as const satisfies readonly ListingKind[];
export type TemplateKind = (typeof TEMPLATE_KINDS)[number];
export const templateUri = (kind: TemplateKind) => `findabis://${kind}/{slug}`;

export function pageUrl(kind: ListingKind, slug: string | null | undefined): string | null {
    const clean = slug?.trim();
    return clean ? absoluteUrl(`/${LISTING_SECTIONS[kind]}/${encodeURIComponent(clean)}`) : null;
}

/** A site path or an already-absolute CDN URL (images, documents), as an absolute URL */
export const siteUrl = (path: string | null | undefined): string | null => (path ? absoluteUrl(path) : null);

/** A Findabis article (the blog's guides), absolute — `search_directory`, `find_articles` and `get_article` link these */
export const articleUrl = (slug: string | null | undefined): string | null => {
    const clean = slug?.trim();
    return clean ? absoluteUrl(`/blog/${encodeURIComponent(clean)}`) : null;
};

/** The text line for a link, or nothing when there is no canonical page */
export const linkLine = (url: string | null) => (url ? `\n  ${url}` : '');
