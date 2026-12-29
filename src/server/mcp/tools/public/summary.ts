/**
 * The public tool copy: name, title and description, the one source for both
 * the registry and the /docs page.
 *
 * `publicTools` carries handlers that call tRPC and the database, so the
 * client bundle must never import it; this file is plain data, and every
 * tool reads its copy from here (`toolCopy`). The summary test still pins
 * the order and that every registered tool has a row.
 *
 * Descriptions are prompts (docs/MCP_PLAN.md, "Tool descriptions are
 * prompts"): when to use the tool, what it returns, and what it does NOT
 * return. Public = bare facts and the public price figures; never stock,
 * stockists, pack sizes on offer or per-pharmacy prices (DECISIONS B2/B3).
 */
export type PublicToolSummary = { name: string; title: string; description: string };

export const PUBLIC_TOOL_SUMMARY: PublicToolSummary[] = [
    {
        name: 'find_clinics',
        title: 'Find medical cannabis clinics',
        description:
            'Find UK clinics that prescribe cannabis-based medicines, nearest first with `near`, filtered by condition, consultation type, CQC rating, fee or patient type. Returns fees, year-one cost and CQC rating; not doctors (free times: find_appointments). Example: {"near":"Leeds","consultationType":"ONLINE"}',
    },
    {
        name: 'get_clinic',
        title: 'Get one clinic in full',
        description:
            'One clinic in full: address, hours, fees and price list, CQC record, patient types taken, partner pharmacies, FAQs. Example: {"slug":"green-leaf-clinic"}',
    },
    {
        name: 'find_pharmacies',
        title: 'Find dispensing pharmacies',
        description:
            'Find UK pharmacies that dispense a clinic\'s prescription, nearest first with `near`, filtered by delivery, collection or rating. Never stock or medicine prices. Example: {"near":"M1 1AE","delivers":true}',
    },
    {
        name: 'get_pharmacy',
        title: 'Get one pharmacy in full',
        description:
            'One pharmacy in full: address, hours, delivery options and prices, GPhC record, partner clinics, FAQs. Never stock or medicine prices. Example: {"slug":"city-pharmacy"}',
    },
    {
        name: 'find_products',
        title: 'Find medical cannabis products',
        description:
            'Find cannabis-based medicines on the UK market by name, brand, strain or dose form, with THC/CBD and the latest public price. Never stock, pack sizes on offer or per-pharmacy prices. Example: {"query":"Pink Kush","category":"FLOWER"}',
    },
    {
        name: 'get_product',
        title: 'Get one product in full',
        description:
            'One product in full: form, strength, strain, brand, terpenes, contents, leaflets, FAQs and its price range when published. No effects or medical uses; never stock. Example: {"slug":"pink-kush-t22"}',
    },
    {
        name: 'find_strains',
        title: 'Find cannabis strains',
        description:
            'Find strain profiles by name or genetics, with THC/CBD ranges. No effects or medical uses are published. Example: {"genetics":"Hybrid"}',
    },
    {
        name: 'get_strain',
        title: 'Get one strain in full',
        description:
            'One strain in full: genetics, cannabinoid ranges, terpenes, flavours, lineage, products made from it, FAQs. No effects or medical uses are published. Example: {"slug":"gelato"}',
    },
    {
        name: 'find_brands',
        title: 'Find medical cannabis brands',
        description:
            'Find the brands that make cannabis-based medicines, by name or dose form, with their listed product counts. Example: {"query":"Tilray"}',
    },
    {
        name: 'get_brand',
        title: 'Get one brand in full',
        description: 'One brand in full: location, website, its listed products and FAQs. Example: {"slug":"tilray"}',
    },
    {
        name: 'find_suppliers',
        title: 'Find medical cannabis suppliers',
        description:
            'Find the cultivators, importers, manufacturers, packagers and distributors behind UK products, by name, role or country, with product counts. Never stock or wholesale prices. Example: {"type":"CULTIVATOR"}',
    },
    {
        name: 'get_supplier',
        title: 'Get one supplier in full',
        description:
            'One supplier in full: its roles, location, website, the brands and products it supplies, FAQs. Never stock or wholesale prices. Example: {"slug":"northern-cultivation"}',
    },
    {
        name: 'find_creators',
        title: 'Find medical cannabis content creators',
        description:
            'Find content creators on Findabis (videos, guides and streams about medical cannabis) by name, country or platform, A-Z. Creators are not reviewed or ranked. Example: {"platform":"youtube"}',
    },
    {
        name: 'get_creator',
        title: 'Get one content creator',
        description:
            'One creator\'s page: where they are based, their channels, recent videos, shop link and FAQs. Never contact details. Example: {"slug":"green-leaf-videos"}',
    },
    {
        name: 'find_articles',
        title: 'Find Findabis articles',
        description:
            'Find Findabis articles (UK law, prescriptions, clinics, products) by words or category, newest first. Example: {"query":"travel abroad"}',
    },
    {
        name: 'get_article',
        title: 'Read one Findabis article',
        description:
            'Read one Findabis article as plain text, with byline, dates and page link. Members-only articles return the link only. Example: {"slug":"how-to-get-a-prescription"}',
    },
    {
        name: 'find_provider_articles',
        title: 'Find articles by clinics and pharmacies',
        description:
            'Find articles UK clinics and pharmacies publish on their own websites (those in the Findabis MCP programme), by words, newest first. Each names the business and links its page on the business\'s own site, to cite. Not Findabis guides (find_articles), not medical advice. Example: {"query":"first consultation"}',
    },
    {
        name: 'get_provider_article',
        title: 'Read one clinic or pharmacy article',
        description:
            'Read one article a UK clinic or pharmacy published on its own website, as plain text, with the business, dates and the page on its site to cite. The business\'s view, not Findabis\'s. Example: {"slug":"what-happens-at-your-first-consultation"}',
    },
    {
        name: 'find_events',
        title: 'Find UK medical cannabis events',
        description:
            'UK medical cannabis events still to come (patient days, clinical conferences, industry meetings), soonest first, by words, audience, format or dates: who each is for, the day, the venue, the price and the organiser\'s booking page. Findabis sells no tickets and runs none of them. Example: {"audience":"PATIENTS"}',
    },
    {
        name: 'get_event',
        title: 'Get one event in full',
        description:
            'One event in full: what it is, who may come, the address, times, every ticket and price, the organiser and where to book on the organiser\'s own page, with the date the facts were read. Says when an event is over. Facts only, never a recommendation. Example: {"slug":"cannconnect-2027"}',
    },
    {
        name: 'compare_providers',
        title: 'Compare clinics or pharmacies',
        description:
            'Compare 2-6 clinics (fees, year-one cost for your own number of follow-ups and prescriptions, CQC, ratings) or 2-6 pharmacies (delivery, GPhC, ratings) in one table. Services only, never medicines. Two listings in full: compare_listings. Example: {"kind":"clinic","slugs":["clinic-a","clinic-b"]}',
    },
    {
        name: 'compare_listings',
        title: 'Compare two listings side by side',
        description:
            'Two clinics, pharmacies, strains, brands or suppliers as their Findabis comparison page states them: the difference in short, fact tables, questions, and the page to cite. Facts only, no winner; not products (patients only on the website). Example: {"kind":"strain","a":"gelato","b":"wedding-cake"}',
    },
    {
        name: 'find_comparisons',
        title: 'Find comparisons worth reading',
        description:
            'Which listings a clinic, pharmacy, strain, brand or supplier is best set beside (alternatives of the same kind), or a kind\'s suggested pairs, each with both slugs and the comparison page. Likeness in stated facts, never a ranking. Example: {"kind":"clinic","slug":"green-leaf-clinic"}',
    },
    {
        name: 'get_clinic_fees',
        title: 'Clinic fees guide',
        description:
            'Every UK clinic that publishes fees, each fee as stated, year one, two and three, reduced-fee schemes (veterans, students, benefits) and recent fee changes, sorted by the fee you choose. Clinic fees only, never medicine prices. Example: {"sort":"yearOne","nation":"Scotland"}',
    },
    {
        name: 'find_appointments',
        title: 'Next free consultation times',
        description:
            'The next free consultation times at up to 6 clinics, by slug or nearest to a place: times and type only, and whether new patients can book directly. Read-only: booking is on the clinic\'s page. Never doctors, prices or advice. Example: {"near":"Leeds","consultationType":"ONLINE"}',
    },
    {
        name: 'search_directory',
        title: 'Search the whole directory',
        description:
            'Search clinics, pharmacies, products, strains, brands, suppliers, creators and articles at once, when the kind is unknown or to get a slug. Each match has a kind, slug, URL and one-line summary. Example: {"query":"Glasgow"}',
    },
    {
        name: 'get_directory_facts',
        title: 'Directory facts and counts',
        description:
            'Live directory totals: listings by kind, the first-consultation fee range and median, and how many pharmacies deliver, with dates. Takes no input. Example: {}',
    },
    {
        name: 'get_statistics',
        title: 'UK medical cannabis in numbers',
        description:
            'The Findabis statistics page as tables: listings by kind and nation, clinic fee medians and ranges, products by form, THC band and brand, strains by type and terpene, and month-by-month growth. Counts of listings, free to cite; never stock, sales or patients. Example: {"section":"fees"}',
    },
    {
        name: 'whats_new',
        title: 'Pages added or changed lately',
        description:
            'Clinics, pharmacies, products, strains, brands, suppliers, creators, articles and events to come whose public page was added or changed in the last 1-30 days, newest first, with slug, URL and date. Says that a page changed, not what changed. Example: {"days":7,"kind":"clinic"}',
    },
    {
        name: 'get_travel_rules',
        title: 'Travelling abroad with medical cannabis',
        description:
            'Taking a UK prescription abroad: a country\'s checked rule (status, documents, permit, official sources, date checked) and nearby countries, or every country with one status, plus the UK\'s own rules. General information, not legal advice. Example: {"country":"Spain"}',
    },
    {
        name: 'explain_topic',
        title: 'Explain a topic',
        description:
            'Cited explainers: how prescribing works, what a specialist checks, records to bring, costs, driving, work and drug tests, changing clinic or pharmacy, shortages, complaints. Describes the rules; never assesses anyone. Example: {"topic":"driving"}',
    },
    {
        name: 'find_guides',
        title: 'Find Findabis guides and tools',
        description:
            'Find the Findabis page for a job: guides (clinic fees, comparisons, moving clinic, travel, figures) and free tools (cost calculator, repeat prescription planner, checklists, records, complaint and travel letters). Returns the page to open, not a result: tools run in the visitor\'s browser. Example: {"query":"letter"}',
    },
    {
        name: 'how_to_join',
        title: 'How to join Findabis',
        description:
            'How a clinic, pharmacy, brand or supplier gets listed and what its workspace does, or how a patient becomes a content creator: who can apply, the steps, the cost, the house rules and the page to apply on. It applies for no one. Example: {"kind":"creator"}',
    },
];

/** One tool's copy; throws at module load if a tool names a row that does not exist */
export function toolCopy(name: string): PublicToolSummary {
    const copy = PUBLIC_TOOL_SUMMARY.find((row) => row.name === name);
    if (!copy) throw new Error(`No public tool copy for ${name}`);
    return copy;
}
