/**
 * One explainer the public MCP serves through `explain_topic` (docs/MCP_INTELLIGENCE_PLAN.md P2 item 6,
 * docs/MCP_BUSINESS_PLAN.md A4). Static text, for the owner to sign before release: a model reads it instead of
 * answering from memory, so every sentence is one the cited sources support (the repo's vetted wording: docs/research/facility/uk-regulation.md,
 * docs/research/clinics/clinical-pathway.md, docs/research/pharmacies/uk-dispensing.md and
 * docs/research/creators/creators-fact-sheet.md). It describes the rules and the published process; it never tells
 * anyone what to do about their own health, and never assesses whether anyone qualifies.
 */
export type KnowledgeSource = { title: string; url: string };

export type KnowledgeTopic = {
    /** The enum value a model passes: lower case, hyphens */
    key: string;
    title: string;
    /** One line: what the topic covers, for the tool's topic list */
    summary: string;
    /** Plain-text paragraphs */
    body: string[];
    sources: KnowledgeSource[];
    /** The day every sentence was last checked against its sources, YYYY-MM-DD */
    reviewedOn: string;
    /** Tools that answer the follow-up questions, by name */
    seeAlso: string[];
    /** It states the law: the answer carries "general information, not legal advice" */
    legal?: boolean;
};

/** The line every answer on a topic that states the law ends with */
export const NOT_LEGAL_ADVICE = 'This is general information, not legal advice.';

/** When the copy was last read against its sources; a change to any topic moves its own date */
export const KNOWLEDGE_REVIEWED_ON = '2026-11-24';

export const SOURCES = {
    rescheduling: {
        title: 'The Misuse of Drugs (Amendments) (Cannabis and Licence Fees) Regulations 2018 (SI 2018/1055)',
        url: 'https://www.legislation.gov.uk/uksi/2018/1055/made',
    },
    mdr16: {
        title: 'Misuse of Drugs Regulations 2001, regulation 16',
        url: 'https://www.legislation.gov.uk/uksi/2001/3998/regulation/16',
    },
    nice: {
        title: 'NICE guideline NG144: cannabis-based medicinal products, recommendations',
        url: 'https://www.nice.org.uk/guidance/ng144/chapter/recommendations',
    },
    nhs: { title: 'NHS: Medical cannabis', url: 'https://www.nhs.uk/medicines/medical-cannabis/' },
    mccs: {
        title: 'Medical Cannabis Clinicians Society: Good Practice Guide V6.1 (August 2026)',
        url: 'https://www.ukmccs.org/wp-content/uploads/2026/08/MCCS_EXT_GOOD_PRACTICE_25-V6.1-Aug-2026.pdf',
    },
    cqc: {
        title: 'CQC: Cannabis-based medicinal products',
        url: 'https://www.cqc.org.uk/guidance-regulation/gps-online-primary-care/cannabis-based-medicinal-products',
    },
    s5a: {
        title: 'Road Traffic Act 1988, section 5A',
        url: 'https://www.legislation.gov.uk/ukpga/1988/52/section/5A',
    },
    thcLimit: {
        title: 'The Drug Driving (Specified Limits) (England and Wales) Regulations 2014',
        url: 'https://www.legislation.gov.uk/uksi/2014/2868/regulation/2',
    },
    drugDriving: { title: 'gov.uk: Drugs and driving: the law', url: 'https://www.gov.uk/drug-driving-law' },
    equality: {
        title: 'Equality Act 2010, section 6 (disability)',
        url: 'https://www.legislation.gov.uk/ukpga/2010/15/section/6',
    },
    workHealth: {
        title: 'Council for Work and Health: Managing cannabis use in the workplace (2026)',
        url: 'https://www.councilforworkandhealth.org.uk/wp-content/uploads/2026/06/2026-07-Managing-Cannabis-Use-in-the-Workplace.pdf',
    },
    cicWork: {
        title: 'Cannabis Industry Council: The use of prescription cannabis at work (2023)',
        url: 'https://www.cicouncil.org.uk/app/uploads/2023/09/FINAL_Cannabis-and-employment.pdf',
    },
    gphcReview: {
        title: 'GPhC: themed review of pharmacies providing cannabis-based products for medicinal use (2025)',
        url: 'https://www.pharmacyregulation.org/about-us/news-and-updates/gphc-publishes-themed-review-pharmacies-providing-cannabis-based-products-medicinal-use',
    },
    mdr15: {
        title: 'Misuse of Drugs Regulations 2001, regulation 15',
        url: 'https://www.legislation.gov.uk/uksi/2001/3998/regulation/15',
    },
    mhraCbpm: {
        title: 'MHRA: guidance on unlicensed cannabis-based products for medicinal use ("specials"), 2020',
        url: 'https://assets.publishing.service.gov.uk/media/5e58eefb86650c53a363f77c/Cannabis_Guidance__unlicensed_CBPMs__updated_2020.pdf',
    },
    thcLimitScotland: {
        title: 'The Drug Driving (Specified Limits) (Scotland) Regulations 2019',
        url: 'https://www.legislation.gov.uk/ssi/2019/83/contents/made',
    },
    nmc: { title: 'NMC: about us', url: 'https://www.nmc.org.uk/about-us/' },
    gmc: { title: 'GMC: Raising a concern about a doctor', url: 'https://www.gmc-uk.org/concerns' },
    gphc: {
        title: 'GPhC: Raising concerns about a pharmacy',
        url: 'https://www.pharmacyregulation.org/raising-concerns',
    },
    phso: { title: 'Parliamentary and Health Service Ombudsman', url: 'https://www.ombudsman.org.uk/' },
} as const satisfies Record<string, KnowledgeSource>;
