import { z } from 'zod';
import { type ListingKind, pageUrl } from '@/server/mcp/links';
import { productDisplayName } from '@/utils';
import { plainText } from '@/utils/jsonLd/shared';
import { isPermanentlyClosed } from '@/utils/permanentlyClosed';
import { CREATOR_LINK_KEYS, socialLinkEntries } from '@/utils/social-links';
import { closedMark } from './clinicRow';
import { type creatorRow, linkRow, permanentlyClosed, SUPPLIER_TYPES, type supplierRow } from './outputs';

/**
 * The typed answers of `get_supplier` and `get_creator`, built field by field from the page procedures' shapes
 * (`supplier.getBySlug`, `creator.getBySlug` + `creator.getShowcase`). Never a phone, an email, a street address, a
 * row id, stock, a wholesale price or a rating (neither kind is reviewed, DECISIONS E3). A creator's video is never
 * tied to a product: that would turn it into an advert for a prescription-only medicine (HMR 2012 regs 279, 284).
 */
const text = z.string().nullable();
const url = z.string().url().nullable().describe('Canonical Findabis page, absolute');
const faqs = z
    .array(z.object({ question: z.string(), answer: z.string(), aiAssisted: z.boolean() }))
    .describe("The page's own FAQs, at most five; an answer is marked AI-assisted when the page labels it so");

/** How many products and videos an answer carries; the page has the rest */
export const MAX_PRODUCTS = 25;
export const MAX_VIDEOS = 6;

export const supplierOutput = {
    kind: z.literal('supplier'),
    name: z.string(),
    slug: z.string(),
    url,
    types: z.array(z.enum(SUPPLIER_TYPES)),
    city: text,
    country: text,
    website: text,
    description: text,
    descriptionAiAssisted: z.boolean(),
    brands: z.array(linkRow).describe('The brands of the products it supplies'),
    products: z.array(linkRow).describe(`Products it supplies, at most ${MAX_PRODUCTS}: names and pages only`),
    productCount: z.number().int().describe('Approved, active products it supplies on Findabis; never stock'),
    permanentlyClosed,
    faqs,
};

export const creatorOutput = {
    kind: z.literal('creator'),
    name: z.string(),
    slug: z.string(),
    url,
    city: text,
    country: text,
    website: text,
    description: text,
    descriptionAiAssisted: z.boolean(),
    channels: z
        .array(z.object({ network: z.string(), url: z.string().url() }))
        .describe('The channels and profiles the creator lists on their page'),
    videos: z
        .array(z.object({ title: z.string(), series: text, publishedOn: text, length: text, url: z.string().url() }))
        .describe(`Videos on their page (from their YouTube feed), at most ${MAX_VIDEOS}`),
    shopUrl: text.describe("The creator's merch shop on their own website; null when it has none"),
    permanentlyClosed,
    faqs,
    note: z.string(),
};

export type SupplierOutput = z.infer<z.ZodObject<typeof supplierOutput>>;
export type CreatorOutput = z.infer<z.ZodObject<typeof creatorOutput>>;
type Faq = z.infer<typeof faqs>[number];
type ShowcaseVideo = { title: string; series: string | null; publishedOn: string | null; length: string | null };

export const CREATOR_NOTE =
    'Creators are not reviewed or rated on Findabis, and what they say in their videos is their own, not medical advice.';

const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null);
const isType = (t: unknown): t is (typeof SUPPLIER_TYPES)[number] =>
    typeof t === 'string' && (SUPPLIER_TYPES as readonly string[]).includes(t);
const linkTo = (kind: ListingKind, rows: any[], name = (r: any) => String(r?.name ?? '')) =>
    rows.filter((r) => r?.name).map((r) => ({ name: name(r), url: pageUrl(kind, r.slug) }));

export function toSupplierRow(s: any): z.infer<typeof supplierRow> {
    return {
        name: String(s.name ?? ''),
        slug: str(s.slug),
        url: pageUrl('supplier', s.slug),
        types: (Array.isArray(s.types) ? s.types : []).filter(isType),
        city: str(s.city),
        country: str(s.country?.name),
        website: str(s.website),
        productCount: Number(s._count?.catalogProducts ?? 0),
        permanentlyClosed: isPermanentlyClosed(s),
    };
}

export function toCreatorRow(c: any): z.infer<typeof creatorRow> {
    return {
        name: String(c.name ?? ''),
        slug: str(c.slug),
        url: pageUrl('creator', c.slug),
        city: str(c.city),
        country: str(c.country?.name),
        permanentlyClosed: isPermanentlyClosed(c),
    };
}

/**
 * A Telegram link to a phone number (t.me/+447700900123, audit of 2026-11-24) is a contact, not a channel: no answer
 * carries one. An invite link (t.me/+AbC…) looks the same, so every t.me/+ link is left out.
 */
const isPhoneLink = (href: string) => {
    try {
        const url = new URL(href);
        return /^(www\.)?(t|telegram)\.me$/i.test(url.hostname) && url.pathname.startsWith('/+');
    } catch {
        return true;
    }
};

const about = (r: any) => {
    const description = plainText(r.description, 500) || null;
    return { description, descriptionAiAssisted: Boolean(r.aiAssisted && description) };
};

/** The brands behind a supplier's products, once each, A–Z as the products are */
function brandsOf(products: any[]): { name: string; url: string | null }[] {
    const seen = new Map<string, any>();
    for (const p of products) if (p?.brand?.name && !seen.has(p.brand.name)) seen.set(p.brand.name, p.brand);
    return linkTo('brand', [...seen.values()]);
}

export function toSupplierDetail(s: any, slug: string, pageFaqs: Faq[]): SupplierOutput {
    const products: any[] = Array.isArray(s.catalogProducts) ? s.catalogProducts : [];
    return {
        ...toSupplierRow(s),
        kind: 'supplier',
        slug,
        url: pageUrl('supplier', slug),
        ...about(s),
        brands: brandsOf(products),
        products: linkTo('product', products.slice(0, MAX_PRODUCTS), (p) => productDisplayName(p)),
        productCount: products.length,
        faqs: pageFaqs,
    };
}

export function toCreatorDetail(
    c: any,
    showcase: { videos?: (ShowcaseVideo & { youtubeUrl: string })[]; shop?: { url?: string } | null } | null,
    pageFaqs: Faq[],
): CreatorOutput {
    return {
        kind: 'creator',
        name: String(c.name ?? ''),
        slug: String(c.slug),
        url: pageUrl('creator', c.slug),
        city: str(c.city),
        country: str(c.country?.name),
        website: str(c.website),
        permanentlyClosed: isPermanentlyClosed(c),
        ...about(c),
        channels: socialLinkEntries(c.socialLinks, CREATOR_LINK_KEYS)
            .filter((l) => !isPhoneLink(l.href))
            .map((l) => ({ network: l.label, url: l.href })),
        videos: (showcase?.videos ?? []).slice(0, MAX_VIDEOS).map((v) => ({
            title: v.title,
            series: str(v.series),
            publishedOn: str(v.publishedOn),
            length: str(v.length),
            url: v.youtubeUrl,
        })),
        shopUrl: str(showcase?.shop?.url),
        faqs: pageFaqs,
        note: CREATOR_NOTE,
    };
}

const links = (label: string, rows: { name: string; url: string | null }[]) =>
    rows.length ? `${label}: ${rows.map((r) => (r.url ? `${r.name} (${r.url})` : r.name)).join('; ')}` : null;
const faqLines = (rows: Faq[]) =>
    rows.length
        ? `FAQs:\n${rows.map((f) => `  Q: ${f.question}\n  A: ${f.aiAssisted ? '(AI-assisted) ' : ''}${f.answer}`).join('\n')}`
        : null;
const aboutLine = (o: { description: string | null; descriptionAiAssisted: boolean }) =>
    o.description && `About: ${o.descriptionAiAssisted ? '(AI-assisted) ' : ''}${o.description}`;
const TYPE_WORD: Record<(typeof SUPPLIER_TYPES)[number], string> = {
    CULTIVATOR: 'cultivator',
    IMPORTER: 'importer',
    MANUFACTURER: 'manufacturer',
    PACKAGER: 'packager',
    DISTRIBUTOR: 'distributor',
};
export const typeWords = (types: (typeof SUPPLIER_TYPES)[number][]) => types.map((t) => TYPE_WORD[t]).join(', ');

export function renderSupplier(o: SupplierOutput): string {
    return [
        `${o.name}${closedMark(o)} (supplier${o.types.length ? `: ${typeWords(o.types)}` : ''})`,
        [o.city, o.country, o.website].filter(Boolean).join(' · ') || null,
        links('Brands', o.brands),
        links(`Products (${o.productCount})`, o.products),
        o.productCount > o.products.length ? `…and ${o.productCount - o.products.length} more on its page` : null,
        aboutLine(o),
        faqLines(o.faqs),
        'Stock and wholesale prices: never public',
        o.url && `Page: ${o.url}`,
    ]
        .filter(Boolean)
        .join('\n');
}

export function renderCreator(o: CreatorOutput): string {
    return [
        `${o.name}${closedMark(o)} (content creator)`,
        [o.city, o.country, o.website].filter(Boolean).join(' · ') || null,
        o.channels.length ? `Channels: ${o.channels.map((c) => `${c.network} ${c.url}`).join(' · ')}` : null,
        o.videos.length
            ? `Videos:\n${o.videos.map((v) => `  ${v.title}${v.publishedOn ? ` (${v.publishedOn})` : ''} ${v.url}`).join('\n')}`
            : null,
        o.shopUrl && `Shop: ${o.shopUrl}`,
        aboutLine(o),
        faqLines(o.faqs),
        o.note,
        o.url && `Page: ${o.url}`,
    ]
        .filter(Boolean)
        .join('\n');
}
