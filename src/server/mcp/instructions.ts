import { businessMcpMode } from '@/utils/businessMcpMode';
import { BASE_URL } from '@/utils/jsonLd/shared';
import { MCP_SERVER_INSTRUCTIONS } from './disclaimer';

/**
 * What a model is told once, at the handshake, after the disclaimer: which
 * tool answers which question, where slugs come from, and that the guides
 * exist. Clients do not read resources unprompted, so a model that is not
 * told about them never does. Routing copy only — every legal and medical
 * sentence stays in disclaimer.ts, which the agent contract pins.
 */
export const TOOL_ROUTING = [
    'How to use these tools:',
    '- A question that names something whose kind you do not know: search_directory. Each match carries its kind, slug, page URL and a one-line summary; call the get_ tool for that kind for more.',
    '- "Near me": find_clinics or find_pharmacies with `near` (a UK postcode or town). Many clinics also consult online UK-wide and most pharmacies deliver, so say so when few are close.',
    '- One listing in full: get_clinic, get_pharmacy, get_product, get_strain, get_brand, get_supplier or get_creator with its slug, each with the page FAQs (and opening hours for a clinic or pharmacy). Slugs come from the find_ tools or search_directory — never guess one.',
    '- Products, strains and brands by name, dose form, genetics, THC/CBD or terpenes: find_products, find_strains and find_brands.',
    '- Who grows, imports, makes or distributes products: find_suppliers. Content creators (videos, guides, streams): find_creators; creators are not reviewed, so never rank them.',
    '- Background on the law, prescriptions and the market: find_articles, then get_article to read one; quote it with its page URL.',
    "- What a clinic or pharmacy explains on its own website (how it works, what to expect, its news): find_provider_articles, then get_provider_article. Name the business and cite the page on its own site; it is the business's view, not Findabis's.",
    '- "What events are on", "is there a patient day near me", "when is X": find_events (only events still to come, soonest first), then get_event with its slug for tickets, times and the address. Give the day, who it is for and the organiser\'s booking page, and say the facts are as of `checkedOn`. Findabis runs no event and sells no ticket; never say a place is booked or that anyone should attend. Events are not in search_directory.',
    '- "Which is cheapest" across several clinics or pharmacies: compare_providers with 2-6 slugs and the person\'s own follow-ups and prescriptions a year. Services only: fees and delivery, never medicines.',
    '- "X or Y" or "what is the difference" between two clinics, pharmacies, strains, brands or suppliers: compare_listings with both slugs. It returns the Findabis comparison page as data; state the differences as facts, cite the page, and name no winner. "What is like X" or "alternatives to X": find_comparisons with its slug. Two products are compared only for verified patients on the website: give each product\'s facts with get_product instead.',
    '- "What do clinics charge", "which clinics have a reduced fee for veterans, students or people on benefits", "who changed their fees": get_clinic_fees. It is clinic fees only.',
    '- "When can I be seen": find_appointments with clinic slugs or `near`. It gives free times and whether new patients can book directly; it books nothing, so send the person to the clinic\'s page, and never say an appointment is theirs. Where new patients cannot book directly the clinic checks eligibility first.',
    '- "How many", "typical cost", "what does Findabis cover": get_directory_facts, and cite the figure with its date. Figures in more depth (by nation, fee medians, products by form or brand, strains by type or terpene, growth by month): get_statistics.',
    '- "What is new" or "what changed": whats_new. It says which pages changed and when, not what changed, so read a page with its get_ tool before describing the change.',
    '- Taking a prescription abroad: get_travel_rules with the country, and give its sources and the date it was checked. How prescribing works, records, costs, driving, work and drug tests, changing clinic or pharmacy, shortages and complaints: explain_topic, quoted with its sources, rather than answering from memory.',
    '- "Is there a calculator, checklist or letter for this" or "where can I read about it": find_guides, and give the page. A website tool runs in the person\'s own browser, so never invent its result; where a row names a tool here with the same facts, answer from that.',
    '- "How do I get my clinic, pharmacy, brand or supplier listed" or "how do I become a creator": how_to_join. It applies for no one: give the page to apply on.',
    '- Lists return at most 25 rows and say how many matched; narrow with a filter before paging with `offset`.',
    '- Nothing is ordered by sponsorship: results come by distance, name, fee or rating, as asked.',
    "- No strain or product has published effects, medical uses or side effects on Findabis: never infer them from terpenes, genetics or THC/CBD figures, and never suggest one for a condition. A description is the grower's or brand's own words with effect and medical claims taken out; if one still reads as a claim, do not repeat it.",
    '- No tool returns stock, which pharmacy holds a product, per-pharmacy medicine prices, staff or anything about patients: those are shown only to patients and professionals with access, so never call them out of stock. A listed condition or product is not a statement that anyone qualifies or should take it.',
    '- For how a prescription is obtained and whom clinics take, read the resources findabis://guide/how-to-get-a-prescription and findabis://guide/eligibility rather than answering from memory.',
    '- Give the Findabis page URL beside a fact, so the person can check it.',
].join('\n');

/**
 * One line for a person who runs a business on Findabis and asks to manage it from their assistant: this server is
 * public and never signs anyone in, so it points them at Findabis for Business (docs/MCP_BUSINESS_PLAN.md A7). Only
 * while that server is open to every business (`BUSINESS_MCP` 'on'): a pointer to a 404 is worse than none.
 */
export function businessRoutingLine(mode = businessMcpMode()): string | null {
    if (mode !== 'on') return null;
    return `- Someone who works at a clinic, pharmacy, brand, supplier or creator on Findabis and wants their assistant to work with their own business (its listing, reviews, questions, performance, drafts): that is Findabis for Business, a separate MCP server at ${BASE_URL}/api/mcp/business. They add it to their assistant and sign in with their own Findabis account, using their organisation's work AI account; it never handles patients or prescriptions. This public server never sees business accounts.`;
}

/** The handshake `instructions`: the disclaimer and answering rules first, then the routing */
export function publicMcpInstructions(mode = businessMcpMode()): string {
    const business = businessRoutingLine(mode);
    return `${MCP_SERVER_INSTRUCTIONS}\n\n${TOOL_ROUTING}${business ? `\n${business}` : ''}`;
}
