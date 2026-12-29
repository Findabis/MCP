import { z } from 'zod';
import { HOW_IT_WORKS, WHO_CAN } from '@/components/pages/Public/Creators/components/AddCreator/rules';
import { CONDUCT_ELIGIBILITY_INTRO, CONDUCT_PATH, CONDUCT_STANDARDS, CONDUCT_VERSION } from '@/content/creatorConduct';
import { brands } from '@/content/platform/brands';
import { clinics } from '@/content/platform/clinics';
import { creators } from '@/content/platform/creators';
import { pharmacies } from '@/content/platform/pharmacies';
import { suppliers } from '@/content/platform/suppliers';
import type { PlatformPageContent } from '@/content/platform/types';
import { McpToolError, type PublicMcpTool } from '@/server/mcp/registry';
import { absoluteUrl } from '@/utils/jsonLd/shared';
import { platformPath } from '@/utils/platformPaths';
import type { PlatformSectionOf } from '@/utils/platformSections';
import { toolCopy } from './summary';

/**
 * How a business or a person gets onto Findabis: a clinic, pharmacy, brand or supplier asks for a listing and can run
 * its work on the software; a patient who makes videos applies for a creator page. Every word is the website's own:
 * the first screen of each Platform hub (`content/platform`: what you get, what it costs, how to start), and for
 * creators the "Become a creator" page's steps and the code of conduct's own lists. Static text, no database; it
 * takes a kind and nothing about the person asking.
 */
const HUBS = { clinic: clinics, pharmacy: pharmacies, brand: brands, supplier: suppliers, creator: creators } as const;
type JoinKind = keyof typeof HUBS;
const JOIN_KINDS = Object.keys(HUBS) as [JoinKind, ...JoinKind[]];

const NOTE =
    'These are the website’s own words. This server cannot apply for anyone or see an application: the person opens the page and applies there. For a question this does not answer, the contact page.';

const point = z.object({ title: z.string(), text: z.string() });

const outputSchema = {
    kind: z.enum(JOIN_KINDS),
    title: z.string(),
    summary: z.string(),
    applyUrl: z.string().url().describe('The form that asks for the listing or the page'),
    softwareUrl: z.string().url().describe('What the workspace does, on the Platform pages'),
    whatYouGet: z.array(point),
    cost: z.object({ value: z.string(), text: z.string() }).nullable(),
    steps: z.array(z.string()).describe('How to start, in order'),
    startUrl: z.string().url().nullable().describe('Where the first step is taken'),
    whoCanApply: z.array(point).describe('Creators: all must be true, and stay true'),
    houseRules: z.array(point).describe('Creators: the code of conduct’s standards'),
    codeOfConductUrl: z.string().url().nullable(),
    contactUrl: z.string().url(),
    note: z.string(),
};

const answersOf = (page: PlatformPageContent): PlatformSectionOf<'answers'> | null =>
    page.sections.find((s): s is PlatformSectionOf<'answers'> => s.kind === 'answers') ?? null;

const list = (title: string, rows: { title: string; text: string }[]) =>
    rows.length ? `${title}\n${rows.map((r) => `- ${r.title}: ${r.text}`).join('\n')}` : null;

export const howToJoin: PublicMcpTool = {
    ...toolCopy('how_to_join'),
    inputSchema: {
        kind: z.enum(JOIN_KINDS).describe('Who is joining: a kind of business, or a content creator.'),
    },
    outputSchema,
    scopes: ['public'],
    handler: async ({ kind }: { kind: JoinKind }) => {
        const hub = HUBS[kind];
        if (!hub) throw new McpToolError(`No such kind. Kinds: ${JOIN_KINDS.join(', ')}.`);
        const answers = answersOf(hub);
        const creator = kind === 'creator';
        const structured = {
            kind,
            title: creator ? 'Become a creator on Findabis' : `Get a ${kind} onto Findabis`,
            summary: hub.lede,
            applyUrl: absoluteUrl(`/${hub.slug}/add`),
            softwareUrl: absoluteUrl(platformPath(hub.slug)),
            whatYouGet: (answers?.get.items ?? []).map(({ title, body }) => ({ title, text: body })),
            cost: answers ? { value: answers.cost.value, text: answers.cost.body } : null,
            // A creator's steps are the application's own (the page's "How it works"); a business's are its hub's
            steps: creator ? HOW_IT_WORKS.map((s) => `${s.title}: ${s.text}`) : (answers?.start.steps ?? []),
            startUrl: answers ? absoluteUrl(answers.start.href) : null,
            whoCanApply: creator ? WHO_CAN.map(({ title, text }) => ({ title, text })) : [],
            houseRules: creator ? CONDUCT_STANDARDS.map(({ title, text }) => ({ title, text })) : [],
            codeOfConductUrl: creator ? absoluteUrl(CONDUCT_PATH) : null,
            contactUrl: absoluteUrl('/contact'),
            note: NOTE,
        };
        const text = [
            `${structured.title}\n${structured.summary}`,
            creator ? `${CONDUCT_ELIGIBILITY_INTRO}` : null,
            list('Who can apply', structured.whoCanApply),
            list('What you get', structured.whatYouGet),
            structured.cost ? `Cost: ${structured.cost.value}. ${structured.cost.text}` : null,
            structured.steps.length
                ? `How to start\n${structured.steps.map((step, i) => `${i + 1}. ${step}`).join('\n')}`
                : null,
            list(`House rules (code of conduct, version ${CONDUCT_VERSION})`, structured.houseRules),
            [
                `Apply: ${structured.applyUrl}`,
                structured.startUrl && structured.startUrl !== structured.applyUrl
                    ? `Start: ${structured.startUrl}`
                    : null,
                `The software: ${structured.softwareUrl}`,
                structured.codeOfConductUrl ? `Code of conduct: ${structured.codeOfConductUrl}` : null,
            ]
                .filter(Boolean)
                .join('\n'),
            NOTE,
        ]
            .filter(Boolean)
            .join('\n\n');
        return { text, structured };
    },
};
