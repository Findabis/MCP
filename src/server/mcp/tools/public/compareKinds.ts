import { z } from 'zod';
import { ANONYMOUS_VIEWER } from '@/server/api/helpers/viewer';
import { McpToolError } from '@/server/mcp/registry';
import { loadKind } from '@/server/services/compare/kinds';
import type { BoundKind, PairContext } from '@/server/services/compare/types';
import { COMPARE_HUB_PATH, comparePath, KIND } from '@/utils/compare/kinds';
import type { CompareKind } from '@/utils/compare/types';
import { absoluteUrl } from '@/utils/jsonLd/shared';

/**
 * The comparisons an outside caller may read (docs/COMPARE_PLAN.md §3): every kind the website opens to everyone.
 * A product pair is for verified patients, signed in on the website, so it is not here: this server never knows who
 * is asking. One name per kind, in the singular the other tools use.
 */
export const COMPARED = {
    clinic: 'clinics',
    pharmacy: 'pharmacies',
    strain: 'strains',
    brand: 'brands',
    supplier: 'suppliers',
} as const satisfies Record<string, CompareKind>;

export type ComparedKind = keyof typeof COMPARED;
export const COMPARED_KINDS = Object.keys(COMPARED) as [ComparedKind, ...ComparedKind[]];

export const comparedKindInput = z
    .enum(COMPARED_KINDS)
    .describe('What is compared. Products are not here: their comparisons are for verified patients on the website.');

/** Said with every answer: a comparison is facts side by side, and a model must not turn it into a verdict */
export const COMPARE_NOTE =
    'Facts as each listing publishes them on Findabis, like for like. It names no winner: do not call one better, and never infer effects or suitability from a figure. Nothing is placed by payment.';

export const PRODUCTS_LINE = `Product comparisons are for verified patients, signed in on the website: ${absoluteUrl(comparePath('products'))}. get_product gives each product's public facts.`;

export const compareHubUrl = () => absoluteUrl(COMPARE_HUB_PATH);
export const pickerUrl = (kind: ComparedKind) => absoluteUrl(comparePath(COMPARED[kind]));

/** No session, no search words, not a crawler: the page as anyone opens it */
export const anonymousReader = (): PairContext => ({ search: {}, viewer: ANONYMOUS_VIEWER, crawler: false });

/** The kind with its listings bound in; refused if the website has since made the kind patients-only */
export async function comparedKind(kind: ComparedKind): Promise<BoundKind> {
    const plural = COMPARED[kind];
    if (KIND[plural].patientsOnly) throw new McpToolError(`${KIND[plural].label} are compared for patients only.`);
    return loadKind(plural);
}

/**
 * The listing a slug names, or null. A listing's key is its slug, or its row id while it has none: an id is never
 * taken here and never handed on, so only a key that is the slug the caller typed counts.
 */
export function listingOf(bound: BoundKind, slug: string) {
    const item = bound.item(slug);
    return item && item.key === slug ? item : null;
}
