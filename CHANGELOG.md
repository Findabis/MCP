# Changelog

Versions match the `version` the server reports in its handshake and on its
[registry card](https://findabis.com/.well-known/mcp/server.json).

## 0.10.0 — 2026-12 (draft: the owner signs the copy before `scripts/release.sh`)

- New `find_events`: UK medical cannabis events still to come (patient days, clinical conferences, industry
  meetings), soonest first, by words, audience, format or dates — who each is for, the day, the venue, the price and
  the organiser's own booking page. Findabis runs none of them and sells no ticket.
- New `get_event`: one event in full — what it is, who may come, the address, times, every ticket, the organiser and
  where to book, with the date the facts were read. Says when an event is over.
- `whats_new` lists events to come that were added or changed (`kind: "event"`).

## 0.9.0 — 2026-12

- New `compare_listings`: two clinics, pharmacies, strains, brands or suppliers as their Findabis comparison page
  states them — the difference in short, the fact tables, a few questions and the page to cite. Facts only, no
  winner. Products are not compared: on the website that page is for verified patients.
- New `find_comparisons`: what a listing is best set beside, or a kind's suggested pairs, each with both slugs and
  the comparison page. Likeness in stated facts, never a ranking.
- New `get_clinic_fees`: the clinic fees guide — every fee each clinic publishes, a first, second and third year,
  reduced-fee schemes, recent fee changes, by nation and sorted on a fee. Clinic fees only, never a medicine price.
- New `get_statistics`: the statistics page as tables in five sections (overview, fees, products, strains, growth).
  Counts of listings, free to cite with the date; never stock, sales or patients.
- New `find_guides`: the Findabis guide or free tool for a job, with its page. The tools run in the visitor's
  browser, so it returns the page and never a result.
- New `how_to_join`: how a clinic, pharmacy, brand or supplier gets listed and what its workspace does, and how a
  patient becomes a creator — who can apply, the steps, the cost, the house rules and the page. It applies for no one.
- New prompt `compare_two` (two names of the same kind). `compare_providers` now says it is the one for several
  clinics or pharmacies and a person's own year.
- README and pictures redrawn for 31 tools.

## 0.8.0 — 2026-12

- New `find_appointments`: the next free first-consultation times at up to six clinics, by name or nearest to a place,
  from each clinic page's own diary. Times and type only. Says whether new patients can book directly or the clinic
  checks them first. Books nothing; booking stays on the clinic's page.
- New `whats_new`: Findabis pages added or changed in the last 1 to 30 days. Says that a page changed, never what
  changed.
- Rate limit: calls from Anthropic's published MCP addresses get 600 a minute per address instead of 60, so the
  people using Claude's connector no longer share one small allowance. IPv6 callers are counted per /64.
- `find_clinics` and `find_appointments` follow each clinic page's own rule on taking new patients; `search_directory`
  leaves out providers that failed a register check or were removed.
- Claude Code plugin: `/plugin install findabis --marketplace Findabis/MCP` adds the server and the six skills
  (`.claude-plugin/`, `.mcp.json`).

## 0.7.0 — 2026-11

- New `find_suppliers` and `get_supplier`: the cultivators, manufacturers and distributors listed on Findabis — roles,
  location, brands and product count, in name order (never by sponsorship). No stock or wholesale prices.
- New `find_creators` and `get_creator`: creators listed on Findabis — channels, recent videos and their shop link.
  Creators are never reviewed or rated, and their videos are not linked to medicines.
- New `get_travel_rules`: one country's checked rule for travelling with prescribed cannabis, with its sources and
  review date and nearby countries, or every country with one status. Not legal advice.
- New `explain_topic`: short, sourced explainers (prescribing, specialist checks, costs, driving, work and drug
  tests, switching, shortages, complaints…). Describes how things work; never advises anyone personally.
- New `find_provider_articles` and `get_provider_article`: articles clinics and pharmacies publish on their own
  Findabis pages (first published in this release).
- `find_strains` takes THC and CBD ranges, terpenes, flavours and "has products". No strain or product carries
  effects, uses or side effects, and the instructions now say never to infer them.
- `get_travel_rules` understands the usual spellings of country names (St Lucia, Côte d'Ivoire, Korea, Burma…) and
  suggests the closest checked names when one is not found.
- Resource templates `findabis://{clinic,pharmacy,product,strain,brand,supplier,creator}/{slug}`, and a lighter tool
  list: each `get_` tool now advertises only its own output shape.

## 0.6.0 — 2026-11

- One `find_` and one `get_` tool per kind. `get_listing` is replaced by `get_clinic`, `get_pharmacy`, `get_strain`
  and `get_brand`; each takes just the page `slug`.
- `search_findabis` is renamed `search_directory`.
- New `find_articles` and `get_article`: Findabis's published articles by topic or category, and the text of one
  (plain text, shortened past 6,000 characters, with its page link). A members-only article returns its link only.
- Leaner definitions: every tool description is one or two sentences with an `Example:` call, parameter
  descriptions are a few words, and the shared rules (no stock, no per-pharmacy prices) sit once in the instructions.
- Breaking: clients that saved the old tool names should re-list tools.

## 0.5.0 — 2026-11

- `search_findabis` answers "what is X" in one call: every hit carries a one-line summary (town, consultation types
  and first fee for a clinic; delivery and collection for a pharmacy; brand, dose form, THC and CBD for a product;
  genetics for a strain; country and product count for a brand), its slug is printed in the text, and Findabis
  articles are searched too.
- `get_listing` returns the page's own FAQs and opening hours (in-person and, for clinics, the online diary).
- New `get_directory_facts`: how many clinics, pharmacies, products, strains and brands are listed, the range and
  median of published first-consultation fees, how many pharmacies deliver or offer collection, and when each
  directory last changed. Aggregates only, each with its directory page.
- Two more prompts beside `find_care_near`: `product_facts` (a product name) and `check_provider` (a clinic or
  pharmacy name).
- The server's `instructions` now end with a short routing guide: which tool answers which question, that slugs come
  from the find tools, that lists cap at 25, that nothing is ordered by sponsorship, and that the guides exist.
- `llms.txt` and the GET probe count tools, guides and prompts from the code (`llms.txt` still said seven).
- README: diagrams for how it works, connecting Claude, which tool answers what, an example answer and what the
  server can and can't see (dark and light, drawn by `scripts/make-docs-images.py`); a "check it's working" step; a
  troubleshooting table; ChatGPT, GitHub Copilot and Windsurf steps to match findabis.com/mcp.

## 0.4.0 — 2026-10

- New `find_brands`: brands by name or dose form, with page link, location, website and how many products each
  lists. Sorted by name or product count, never by sponsorship.
- `offset` on `find_clinics`, `find_pharmacies`, `find_products`, `find_strains` and `find_brands` for the next
  page; every list answer says which offset comes next.
- `plugin.json` and `mcp.json` ([Agent Plugins](https://agent-plugins.org)) and `gemini-extension.json`, so Cursor
  and Gemini CLI can install the server from this repo.

## 0.3.0 — 2026-10

- Eight public, read-only tools: `find_clinics`, `find_pharmacies`, `find_products`, `get_product`,
  `find_strains`, `get_listing`, `compare_providers`, `search_findabis`.
- Every tool returns typed structured content alongside text.
- Medical disclaimer and answering rules sent as the server's `instructions`.
- Public rate limit: 60 requests per minute per client.
- Listed in the official MCP Registry as `com.findabis/findabis`.
