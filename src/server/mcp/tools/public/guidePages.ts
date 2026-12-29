import { RIGHTS_TOPICS, rightsPath } from '@/components/pages/Public/Rights/content';
import { TOOLS, TOOLS_PATH, type ToolEntry } from '@/components/pages/Public/Tools/catalogue';
import { CONDITIONS } from '@/content/conditions';
import { conditionsHubIsPublic } from '@/content/conditions/release';
import { COMPARE_HUB_PATH, comparePath, KIND } from '@/utils/compare/kinds';
import { guideIsPublic } from '@/utils/guides/release';
import { LEARN_PATH } from '@/utils/learn/paths';
import { learnIsPublic } from '@/utils/learn/release';
import { terpenesListPath } from '@/utils/profileLibraryMode';

/**
 * The pages `find_guides` can point a person to: the guides hub's pages (`/guides`) and every tool in the tools
 * catalogue (`/tools`). Plain data, no database. A page is offered only while everyone can open it: a part held for
 * its reading (rights, conditions, the amount tools: `utils/guides/release`) is left out until its switch is on,
 * exactly as the sitemap leaves it out. `answeredBy` names the tool on this server that returns the same facts as
 * data, so a model answers from the data and cites the page.
 */
export type GuideRow = {
    type: 'guide' | 'tool';
    /** A tool's kind ("Calculator", "Letter"); "Guide" for a page that is read */
    kind: string;
    title: string;
    summary: string;
    path: string;
    /** Who can open it: a patients' tool reads the signed-in patient's own records */
    audience: 'everyone' | 'verified patients';
    /** What the visitor leaves with (tools) */
    gives: string[];
    answeredBy: string | null;
};

type Guide = {
    title: string;
    summary: string;
    path: string | null;
    answeredBy?: string;
    open?: () => boolean;
    patients?: boolean;
};

const COMPARED = Object.values(KIND).map(
    (words): Guide => ({
        title: words.title,
        summary: words.what,
        path: comparePath(words.kind),
        patients: words.patientsOnly,
        answeredBy: words.patientsOnly ? undefined : 'compare_listings',
    }),
);

/** The guides hub's pages, in its order: costs and clinics, living with a prescription, figures and the plant */
const GUIDES: Guide[] = [
    {
        title: 'Clinic fees',
        summary:
            'Every listed UK clinic’s published fees side by side, a first and second year, by nation and need, with each clinic’s own fees page as the source.',
        path: '/clinics/clinic-fees',
        answeredBy: 'get_clinic_fees',
    },
    {
        title: 'Every comparison',
        summary: 'Clinics, pharmacies, strains, products, brands and suppliers, each set side by side on facts.',
        path: COMPARE_HUB_PATH,
        answeredBy: 'find_comparisons',
    },
    ...COMPARED,
    {
        title: 'Moving clinic',
        summary: 'Start a transfer to a clinic that takes them, through Findabis.',
        path: '/clinics/transfer',
    },
    {
        title: 'Eligibility questions',
        summary:
            'The questions clinics ask before taking a patient, and which clinics may look further. Not an assessment.',
        path: '/eligibility-test',
    },
    {
        title: 'Travelling with medical cannabis',
        summary: 'What each country allows, the papers to carry and the airport, with official sources.',
        path: '/travelling-with-medical-cannabis',
        answeredBy: 'get_travel_rules',
    },
    // The rights guides, each a page of its own, listed at `/guides#rights` (there is no `/rights` page)
    ...RIGHTS_TOPICS.map((topic) => ({
        title: topic.title,
        summary: `${topic.lede} Information, not legal advice.`,
        path: rightsPath(topic.slug),
        open: () => guideIsPublic('rights'),
    })),
    {
        title: 'Conditions',
        summary: 'What NICE and the NHS say about a condition, and the clinics that accept it. Assesses no one.',
        path: '/conditions',
        open: () => conditionsHubIsPublic(CONDITIONS),
    },
    {
        title: 'UK medical cannabis in numbers',
        summary: 'Clinics and pharmacies by nation, clinic fees, products and strains, free to cite, with a download.',
        path: '/statistics',
        answeredBy: 'get_statistics',
    },
    {
        title: 'Products by form and THC strength',
        summary: 'The catalogue by form and by the THC each product states.',
        path: '/products/strength',
        answeredBy: 'find_products',
    },
    {
        title: 'Strains by THC',
        summary: 'Strain profiles by the THC range each states.',
        path: '/strains/strength',
        answeredBy: 'find_strains',
    },
    { title: 'Strain types', summary: 'Indica, sativa and hybrid, and the strains of each.', path: '/strains/types' },
    {
        title: 'Cannabis terpenes',
        summary: 'What each terpene is, where else it is found and the strains that carry it. No effects are claimed.',
        // Null while the profile library is switched off: the page would answer 404
        path: terpenesListPath(),
    },
    {
        title: 'Learn',
        summary: 'The science, the law and how each kind of business works, as short courses.',
        path: LEARN_PATH,
        open: learnIsPublic,
    },
    {
        title: 'Articles',
        summary: 'Findabis articles on UK law, prescriptions, clinics and products.',
        path: '/blog',
        answeredBy: 'find_articles',
    },
    {
        title: 'All guides',
        summary: 'The hub: fees, comparing and moving clinic, tools, travel, the figures and the plant.',
        path: '/guides',
    },
    {
        title: 'All tools',
        summary: 'Calculators, checklists, finders and letters. Nothing typed into a tool is stored or sent.',
        path: TOOLS_PATH,
    },
];

/** The MCP tool that returns the same facts as a data tool's page */
const TOOL_ANSWERS: Record<string, string> = {
    'clinic-cost-calculator': 'get_clinic_fees',
    'clinic-budget-planner': 'get_clinic_fees',
    'reduced-fee-finder': 'get_clinic_fees',
    'clinic-shortlist': 'compare_providers',
    'switching-checklist': 'compare_listings',
    'pharmacy-delivery-finder': 'find_pharmacies',
    'travel-rules-finder': 'get_travel_rules',
};

const slugOf = (tool: ToolEntry) => tool.href.slice(TOOLS_PATH.length + 1);

/** Whether everyone may be told about a tool: its release switch is on (a patients' tool is, and says who it is for) */
export const toolIsListed = (tool: ToolEntry): boolean =>
    tool.section === 'patientTools' || guideIsPublic(tool.section);

/** Every page a person can be sent to today. `notReady` holds the data tools with nothing to list yet (toolReadiness) */
export function guideRows(notReady: ReadonlySet<string> = new Set()): GuideRow[] {
    const guides = GUIDES.flatMap((guide): GuideRow[] =>
        guide.path && (guide.open?.() ?? true)
            ? [
                  {
                      type: 'guide',
                      kind: 'Guide',
                      title: guide.title,
                      summary: guide.summary,
                      path: guide.path,
                      audience: guide.patients ? 'verified patients' : 'everyone',
                      gives: [],
                      answeredBy: guide.answeredBy ?? null,
                  },
              ]
            : [],
    );
    const tools = TOOLS.filter((tool) => toolIsListed(tool) && !notReady.has(slugOf(tool))).map(
        (tool): GuideRow => ({
            type: 'tool',
            kind: tool.kind,
            title: tool.title,
            summary: tool.lede,
            path: tool.href,
            audience: tool.section === 'patientTools' ? 'verified patients' : 'everyone',
            gives: tool.gives,
            answeredBy: TOOL_ANSWERS[slugOf(tool)] ?? null,
        }),
    );
    return [...guides, ...tools];
}
