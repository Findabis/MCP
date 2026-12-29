<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/banner-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="assets/banner-light.svg">
  <img alt="Findabis MCP — UK medical cannabis directory for AI assistants" src="assets/banner-dark.svg" width="100%">
</picture>

<br/>

[![MCP Registry](https://img.shields.io/badge/MCP_Registry-com.findabis%2Ffindabis-01c7a4?style=flat-square&labelColor=090909)](https://registry.modelcontextprotocol.io/)
[![Read only](https://img.shields.io/badge/tools-33_read--only-01c7a4?style=flat-square&labelColor=090909)](#the-tools)
[![No login](https://img.shields.io/badge/login-not_needed-01c7a4?style=flat-square&labelColor=090909)](#what-it-can-and-cant-see)
[![Licence](https://img.shields.io/badge/licence-MIT-01c7a4?style=flat-square&labelColor=090909)](LICENSE)

</div>

## What is this?

[Findabis](https://findabis.com) is a directory of UK medical cannabis clinics, pharmacies and products.

This MCP server lets AI assistants like Claude, ChatGPT and Gemini look things up in it directly, so answers about clinics, fees, products, suppliers, travel rules and the UK figures come from current data rather than guesswork.

It's hosted, so there's nothing to install or run.

## How it works

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/how-it-works-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="assets/how-it-works-light.svg">
  <img alt="How it works: you ask a question, your assistant picks a Findabis tool and calls it, the Findabis MCP server reads the live directory, and the assistant answers with a page link for each fact. Below, an example exchange about clinics near Leeds." src="assets/how-it-works-light.svg" width="100%">
</picture>

You ask your assistant a question. It picks one of the Findabis tools, calls it over the open [Model Context Protocol](https://modelcontextprotocol.io), and answers from what comes back, with a link to the Findabis page behind every fact. Your chat never goes to Findabis: only the tool call does, the same request the website itself makes.

## Getting started

Add this URL to your AI assistant:

```
https://findabis.com/api/mcp
```

That's it. No account, no API key.

### Claude (web, desktop and mobile)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/connect-claude-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="assets/connect-claude-light.svg">
  <img alt="Where the setting lives in Claude: Settings, then Connectors, then Add custom connector. The dialog takes a name, Findabis, and the server address. A schematic, not a screenshot." src="assets/connect-claude-light.svg" width="100%">
</picture>

1. Open **Settings → Connectors** and choose **Add custom connector**.
2. Name it **Findabis** and paste the URL above. Leave the OAuth fields empty: no login is needed.
3. In a new chat, open the tools menu, turn Findabis on, and ask your question.

### Claude Code

As a plugin (the server plus the [skills](#agent-skills) below), in Claude Code:

```
/plugin install findabis --marketplace Findabis/MCP
```

On an older Claude Code, add the marketplace first: `/plugin marketplace add Findabis/MCP`, then
`/plugin install findabis@findabis`. Or add the server alone:

```bash
claude mcp add --transport http findabis https://findabis.com/api/mcp
```

### Cursor

<a href="https://cursor.com/install-mcp?name=findabis&config=eyJ1cmwiOiJodHRwczovL2ZpbmRhYmlzLmNvbS9hcGkvbWNwIn0="><picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://cursor.com/deeplink/mcp-install-dark.svg">
  <img alt="Add Findabis to Cursor" src="https://cursor.com/deeplink/mcp-install-light.svg" height="32">
</picture></a>

One click: it opens Cursor and adds a server named **findabis** with the URL above. Cursor needs to be installed on the machine you click from. Or paste the config from the section below.

> [!NOTE]
> Use this button rather than the one on cursor.directory for now. That listing installs the server under the name `server` and passes it a `type` field from the plugin manifest that Cursor's own config doesn't use.

### Gemini CLI

```bash
gemini extensions install https://github.com/Findabis/MCP
```

### ChatGPT

1. Open **Settings → Apps & Connectors**. Custom servers sit under **Advanced settings** (developer mode).
2. Create a connector named **Findabis**, paste the URL above, and choose **No authentication**.
3. Add Findabis to a chat from the **+** menu and ask your question.

<details>
<summary><b>VS Code and GitHub Copilot, Windsurf, config files, and everything else</b></summary>

<br/>

**VS Code / GitHub Copilot** — add `.vscode/mcp.json` to your project (or run *MCP: Add Server* from the command palette), start the server from the file, then pick Findabis in Copilot Chat's tools list in agent mode:

```json
{
  "servers": {
    "findabis": { "type": "http", "url": "https://findabis.com/api/mcp" }
  }
}
```

**Cursor** by hand (`~/.cursor/mcp.json`):

```json
{
  "mcpServers": {
    "findabis": { "url": "https://findabis.com/api/mcp" }
  }
}
```

**Windsurf** (`~/.codeium/windsurf/mcp_config.json`):

```json
{
  "mcpServers": {
    "findabis": { "serverUrl": "https://findabis.com/api/mcp" }
  }
}
```

**Gemini CLI** by hand (`~/.gemini/settings.json`, then restart; `/mcp` lists the tools):

```json
{
  "mcpServers": {
    "findabis": { "httpUrl": "https://findabis.com/api/mcp" }
  }
}
```

**Anything else that speaks MCP:** streamable HTTP at the URL above (POST). A plain GET on the same URL returns a description of the server; the registry card lives at
[`/.well-known/mcp/server.json`](https://findabis.com/.well-known/mcp/server.json), and there's a copy in [`server.json`](server.json).

</details>

### Check it's working

Ask: *"How many clinics are listed on Findabis, and what does a first consultation typically cost?"*

Your assistant should call `get_directory_facts` and answer with counts, a fee range and links to the directory. If it answers from memory instead, Findabis isn't switched on in that chat yet (see [Troubleshooting](#troubleshooting)).

## What an answer looks like

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/example-answer-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="assets/example-answer-light.svg">
  <img alt="An illustrated chat: the question about clinics near Leeds, the find_clinics tool call with its arguments, three clinics with distance, consultation types, fees and a Findabis page link each, and the reminder that Findabis is a directory, not medical advice. Names are blanked and figures are examples." src="assets/example-answer-light.svg" width="100%">
</picture>

Every answer links to the Findabis page it came from, so you can check a figure yourself. The server also reminds the assistant, on every connection, that Findabis is a directory and not medical advice.

## New in 0.10.0

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/new-in-0-10-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="assets/new-in-0-10-light.svg">
  <img alt="New in 0.10.0, six cards. UK events, new: patient days, conferences and industry meetings still to come, soonest first, with who each is for, the day, the venue, the price and the organiser's page to book on (find_events, get_event). From 0.9.0: two listings side by side, no winner named (compare_listings, find_comparisons); the clinic fees guide (get_clinic_fees); the UK in numbers (get_statistics); guides and free tools (find_guides); joining Findabis (how_to_join)." src="assets/new-in-0-10-light.svg" width="100%">
</picture>

- **UK events.** `find_events` lists the UK medical cannabis events still to come, soonest first: patient days, clinical conferences and industry meetings, by words, audience, in person or online, or dates. `get_event` gives one in full: who may come, the address, times, every ticket and the organiser's own page to book on, with the date the facts were read. Findabis runs none of them and sells no ticket. `whats_new` also lists events added or changed.

Added in 0.9.0:

- **Two listings side by side.** `compare_listings` gives two clinics, pharmacies, strains, brands or suppliers as their Findabis comparison page states them: the difference in short, the fact tables, a few questions and the page to cite. `find_comparisons` says what a listing is best set beside. Facts only: no winner is named, and nothing is ranked.
- **The clinic fees guide.** `get_clinic_fees` lists every clinic that publishes fees: each fee as stated, a first, second and third year, reduced-fee schemes (veterans, students, people on benefits) and recent fee changes, by nation and sorted on the fee you choose. Clinic fees only. The pharmacy charges for the medicine, and that is never included.
- **The UK in numbers.** `get_statistics` returns the [statistics page](https://findabis.com/statistics) as tables: listings by kind and nation, clinic fee medians and ranges, products by form, THC band and brand, strains by type and terpene, and growth by month. Free to cite (CC BY 4.0) with the date. It counts listings, never stock, sales or patients.
- **Guides and free tools.** `find_guides` finds the Findabis page for a job: the cost calculator, checklists, a records request, a complaint or travel letter. The tools run in your own browser, so the assistant gives you the page and never makes up a result.
- **Joining Findabis.** `how_to_join` explains how a clinic, pharmacy, brand or supplier gets listed and what its workspace does, and how a patient becomes a creator: who can apply, the steps, the cost and the page to apply on. It applies for no one.
- **A fourth prompt.** `compare_two` takes two names and sets them side by side.

Added in 0.8.0: `find_appointments` gives the next free consultation times at up to six clinics and says whether new patients can book directly (booking stays on the clinic's page), and `whats_new` lists the pages added or changed in the last 1 to 30 days.

Products are not compared here. On the website a product comparison is for verified patients who are signed in, and this server never knows who is asking.

## Things you can ask

- *"What's Blue Dream, and what does Findabis list for it?"*
- *"Which clinics near Leeds do video consultations, and what's the first appointment?"*
- *"Compare these three clinics on what a new patient pays in the first year."*
- *"What's actually in this oil — carrier oil, allergens, THC and CBD?"*
- *"Find me pharmacies near SW1A that deliver."*
- *"How many clinics are on Findabis, and what does a first consultation typically cost?"*
- *"Is this pharmacy registered, and what did its last GPhC inspection say?"*
- *"I'm going to Spain with my prescription. What does the Findabis travel guide say, and when was it checked?"*
- *"What's the law on driving with a prescribed cannabis medicine?"*
- *"Which UK companies import medical cannabis, and which brands do they supply?"*
- *"Set these two clinics side by side. How do their fees and the way they see patients differ?"*
- *"Which clinics publish a reduced fee for veterans or students, and what does it take off?"*
- *"How many UK clinics are based in each nation, and what is the median first fee?"*
- *"When is the next free video consultation at a clinic near Leeds?"*
- *"Is there a Findabis tool that writes a request for my medical records?"*
- *"How do I become a creator on Findabis, and who can apply?"*
- *"Are there any medical cannabis patient events in the UK in the next few months, and are they free?"*

## The tools

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/pick-a-tool-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="assets/pick-a-tool-light.svg">
  <img alt="The 33 tools as cards, each with the question it answers and what it returns: find_clinics, get_clinic, find_pharmacies, get_pharmacy, find_products, get_product, find_strains, get_strain, find_brands, get_brand, find_suppliers, get_supplier, find_creators, get_creator, find_articles, get_article, find_provider_articles, get_provider_article, find_events, get_event, compare_providers, compare_listings, find_comparisons, get_clinic_fees, find_appointments, search_directory, get_directory_facts, get_statistics, whats_new, get_travel_rules, explain_topic, find_guides and how_to_join, the two added in 0.10.0 marked New. Below them, the four prompts, the three guides and the listing addresses." src="assets/pick-a-tool-light.svg" width="100%">
</picture>

There are 33, and they all just read:

| Tool | What it's for |
|---|---|
| `find_clinics` | Clinics that can prescribe, nearest first from a postcode or town, with fees, consultation types, CQC rating and reviews |
| `get_clinic` | One clinic in full: address, hours, fees and price list, CQC record, patient types taken, partner pharmacies, FAQs |
| `find_pharmacies` | Pharmacies that dispense a prescription you already have, with delivery and collection |
| `get_pharmacy` | One pharmacy in full: address, hours, delivery options and prices, GPhC record, partner clinics, FAQs |
| `find_products` | Products by name, brand, strain or form, with THC/CBD and the latest published UK price |
| `get_product` | Everything public about one product: strength, terpenes, ingredients, allergens, leaflets |
| `find_strains` | Strain profiles by name or genetics, THC and CBD range, terpenes and flavours; never effects or uses |
| `get_strain` | One strain in full: genetics, cannabinoid ranges, terpenes, flavours, lineage, products made from it |
| `find_brands` | The brands behind UK products, by name or dose form, with how many products each lists |
| `get_brand` | One brand in full: location, website, its listed products and FAQs |
| `find_suppliers` | The cultivators, importers, manufacturers, packagers and distributors behind UK products, by role or country, with product counts |
| `get_supplier` | One supplier in full: roles, location, website, the brands and products it supplies, FAQs. Never stock or wholesale prices |
| `find_creators` | Content creators on Findabis by name, country or platform, A–Z. Creators are never reviewed or ranked |
| `get_creator` | One creator's page: where they're based, their channels, recent videos, shop link and FAQs. Never contact details |
| `find_articles` | Findabis's own articles on UK law, prescriptions, clinics and products, by words or category, newest first |
| `get_article` | One Findabis article as plain text, with byline, dates and page link |
| `find_provider_articles` | Articles that clinics and pharmacies publish on their own websites (the MCP programme), each naming the business and linking its page to cite |
| `get_provider_article` | One of those articles as plain text; the business's view, not Findabis's |
| `find_events` | UK medical cannabis events still to come, soonest first, by words, audience, format or dates: who each is for, the day, the venue, the price and the organiser's booking page |
| `get_event` | One event in full: what it is, who may come, the address, times, every ticket, the organiser and where to book. Says when an event is over. Findabis sells no ticket |
| `compare_providers` | Two to six clinics side by side (fees, and a year-one cost for your own number of follow-ups and prescriptions), or two to six pharmacies (delivery, GPhC record) |
| `compare_listings` | Two clinics, pharmacies, strains, brands or suppliers as their comparison page states them: the difference in short, the fact tables and the page to cite. No winner, and not products |
| `find_comparisons` | What a listing is best set beside, or the pairs worth reading for a kind, each with its comparison page. Likeness in stated facts, never a ranking |
| `get_clinic_fees` | The clinic fees guide: every published fee, years one to three, reduced-fee schemes and recent fee changes, by nation, sorted on a fee. Clinic fees only |
| `find_appointments` | The next free consultation times at up to six clinics, by name or nearest to a place, and whether new patients can book directly. It books nothing |
| `search_directory` | One search across clinics, pharmacies, products, strains, brands, suppliers, creators and articles, when you're not sure what you're looking for; every hit comes with its kind, slug, page link and a one-line summary |
| `get_directory_facts` | How many clinics, pharmacies, products, strains and brands are listed, the spread of first-consultation fees, how many pharmacies deliver |
| `get_statistics` | The statistics page as tables: listings by kind and nation, clinic fee medians and ranges, products by form, THC band and brand, strains by type and terpene, growth by month. Free to cite |
| `whats_new` | The pages added or changed in the last 1 to 30 days, newest first. That a page changed, never what changed |
| `get_travel_rules` | Taking a UK prescription abroad: a country's checked rule (what to carry, any permit, official sources, the date checked) and nearby countries, or every country with one status, plus the UK's own rules. General information, not legal advice |
| `explain_topic` | Cited explainers: how prescribing works, what a specialist checks, records to bring, costs, driving, work and drug tests, changing clinic or pharmacy, shortages, complaints |
| `find_guides` | The Findabis guide or free tool for a job (calculators, checklists, planners, letters), with its page. The tools run in your own browser |
| `how_to_join` | How a clinic, pharmacy, brand or supplier gets listed, and how a patient becomes a creator: who can apply, the steps, the cost and the page. It applies for no one |

The `find_` tools return up to 25 at a time; pass `offset` for the next page (each answer says where it starts).

There are also four prompts, which show up as slash-commands in Claude Desktop, Claude Code and Cursor: `find_care_near` (a town or postcode), `product_facts` (a product name), `check_provider` (a clinic or pharmacy name) and `compare_two` (two names of the same kind). And three guides the assistant can read: how to get a prescription in the UK, who clinics take, and what Findabis is.

Listings can also be attached by address, in clients that support resource templates: `findabis://clinic/{slug}`, and the same for `pharmacy`, `product`, `strain`, `brand`, `supplier` and `creator`. Each reads exactly what the matching `get_` tool returns.

### Agent skills

Six [Agent Skills](https://agentskills.io) in [`skills/`](skills/) teach an assistant which tool to call, how to chain them and what it must not say:

| Skill | For |
| --- | --- |
| [`findabis`](skills/findabis/SKILL.md) | Any UK medical cannabis question: picks the tool and sets the answering rules |
| [`find-a-clinic`](skills/find-a-clinic/SKILL.md) | Clinics near a place, online clinics, fees and year-one cost compared |
| [`find-a-pharmacy`](skills/find-a-pharmacy/SKILL.md) | Where to fill a prescription, delivery prices, collection |
| [`check-a-provider`](skills/check-a-provider/SKILL.md) | Is a clinic or pharmacy listed and registered (CQC / GPhC) |
| [`medicine-lookup`](skills/medicine-lookup/SKILL.md) | What a product contains, strain genetics, what a brand makes |
| [`uk-directory-facts`](skills/uk-directory-facts/SKILL.md) | Live, dated figures to cite |

In Claude Code, copy a folder into `~/.claude/skills/`; in Claude.ai, upload it under Settings → Capabilities → Skills.

## What it can and can't see

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/what-it-sees-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="assets/what-it-sees-light.svg">
  <img alt="Two lists. It sees: public clinic, pharmacy, product, strain, brand, supplier and creator listings, UK events to come, the travel guide, cited explainers, the directory's counts, the comparison pages, the clinic fees guide, the statistics page, and the guides and free tools. It never sees or does: accounts, patients or personal data; stock, stockists or per-pharmacy prices; product comparisons, which are on the website for verified patients; booking, buying, applying or sending anything; ranking by sponsorship." src="assets/what-it-sees-light.svg" width="100%">
</picture>

- It only sees public information: what's already on findabis.com, plus short explainers that cite their official sources. No accounts, no patients, no personal data — ever.
- It can't book, buy, apply, change or send anything.
- It doesn't share stock levels, which pharmacy holds what, or per-pharmacy medicine prices. Those stay with patients and professionals who are signed in.
- It compares services and describes medicines. Two products are never set side by side here: that page is for verified patients on the website.
- Please be gentle with it: 60 requests a minute per client is plenty for normal use. Bulk-copying the directory isn't allowed under the [Findabis Terms](https://findabis.com/policies/terms).

## Findabis for Business (private beta)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/business-connect-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="assets/business-connect-light.svg">
  <img alt="Findabis for Business, in private beta. Five steps: add the business server to your assistant, sign in to Findabis, pick your business, confirm it's you with a fresh 2FA code or passkey, then your business's own tools. Tools per kind of business: clinics 12, pharmacies 13, brands 11, suppliers and cultivators 9, creators 10. Patients first: no patient's or customer's details in any answer; no prescriptions, consultation notes, dispensing or payments; only your organisation's work AI account. Patient and prescription work stays inside Findabis, with Finny." src="assets/business-connect-light.svg" width="100%">
</picture>

A second, separate server is for the people who run a business on Findabis: a clinic, pharmacy, brand, supplier or creator. A team member connects their organisation's AI assistant to **their own business**. They get that business's tools, limited to what their role may do. It's in a private beta with a few businesses.

1. Add `https://findabis.com/api/mcp/business` to your assistant. In Claude, use **Settings → Connectors → Add custom connector**. In Claude Code, run `claude mcp add --transport http findabis-business https://findabis.com/api/mcp/business`, then `/mcp` → **Authenticate**.
2. Sign in to Findabis with your own account and pick your business, if you work at more than one.
3. Confirm it's you with a fresh 2FA code or a passkey. Tick *"I'm connecting my organisation's work AI account."* and press **Allow**. No API key changes hands.

| Business | Tools | Highlights |
|---|---|---|
| Clinic | 12 | Your overview and performance, "how AI assistants see you", your schedule with no patient named, reviews and replies, patient questions and answers, listing text and hours, blog and FAQ drafts, a ticket to Findabis |
| Pharmacy | 13 | The clinic set where it fits, plus the order queue with no patient named, and your stock |
| Brand | 11 | Your products and who stocks them; new products and edits sent to Findabis to review |
| Supplier or cultivator | 9 | Stock by batch, your wholesale orders, your licence status |
| Creator | 10 | Which videos link to which products, finding products to link, linking one |

Changes need the business admin's **Allow changes** switch and the person's tick when they connect. Blog posts and FAQs are saved as drafts, review replies and answers go to moderation, and listing text and opening hours change straight away. A business's admins switch it on in **Settings → AI assistants**. They see every connection and what it did, and can stop any of them. Each person sees their own connections under **Account → Security**.

> [!IMPORTANT]
> **Business data only.** No answer ever contains a patient's or a customer's details. The server can't see or change patients, prescriptions, consultation notes, dispensing, controlled drugs or payments: that work stays inside Findabis, with Finny. Use your organisation's work AI account, never a personal one.

Its code isn't in this repo: it lives inside the Findabis app with the rest of the business workspace.

## The important bit

> [!IMPORTANT]
> Findabis is a directory, not a clinic or a pharmacy, and nothing here is medical advice. It tells you what providers offer, never what anyone should take. That's a conversation for you and a specialist doctor.
>
> In the UK, cannabis-based medicines are prescription only, and only a specialist can prescribe them. Having cannabis without a prescription is still an offence.

The server tells your AI assistant all of this at the start of every session, so it should pass it on too.

## Troubleshooting

| What you see | What it means |
|---|---|
| The assistant answers without using Findabis | Findabis isn't switched on in that chat. In Claude, open the tools menu and turn it on; in Cursor and Gemini CLI, restart after adding the server. |
| `rate limit exceeded — wait a minute and retry` | 60 requests a minute from one address. A shared office or VPN address shares that budget. Wait a minute and ask again. |
| `Method Not Allowed: this server offers no SSE stream` | The client opened an old-style SSE connection. The server speaks streamable HTTP, so choose *HTTP* or *streamable HTTP* when adding it, or update the client. |
| `404 Not Found` | The address must be exactly `https://findabis.com/api/mcp`. Findabis customer websites and portal domains don't serve it. |

## Found a problem?

If it's a security issue, please email **info@findabis.com** rather than opening a public issue — there's more in [SECURITY.md](SECURITY.md). For anything else (wrong data, a missing clinic, ideas), issues are very welcome.

## Source code

The code behind the public server is in [`src/`](src), so you can see exactly what each tool does and what it returns.

It runs inside the Findabis app and uses the app's own database and helpers, so it won't run on its own from this repo. It's here so it can be read and checked. Findabis's internal tools aren't included.

| Where | What |
|---|---|
| [`src/app/api/mcp/route.ts`](src/app/api/mcp/route.ts) | The endpoint: rate limits and the connection |
| [`src/server/mcp/publicServer.ts`](src/server/mcp/publicServer.ts) | Registers the tools with their read-only hints, the guides and the prompts |
| [`src/server/mcp/prompts.ts`](src/server/mcp/prompts.ts) | The four prompts and what each asks the assistant to do |
| [`src/server/mcp/instructions.ts`](src/server/mcp/instructions.ts) | The tool-routing guide every session gets after the disclaimer |
| [`src/server/mcp/tools/public/`](src/server/mcp/tools/public) | The 33 tools and the shape of what they return |
| [`src/server/mcp/templates.ts`](src/server/mcp/templates.ts) | The listing addresses (`findabis://clinic/{slug}` and the rest), each read through its `get_` tool |
| [`src/server/mcp/knowledge/`](src/server/mcp/knowledge) | The explainers `explain_topic` serves, with their sources |
| [`src/server/mcp/disclaimer.ts`](src/server/mcp/disclaimer.ts) | The medical disclaimer every session gets |

The diagrams in this README are SVG files in [`assets/`](assets), generated by [`scripts/make-docs-images.py`](scripts/make-docs-images.py) so they can be redrawn when the tools change. The assistant marks are their owners', used only to name the products that connect.

Releasing a new version, and how it reaches the MCP Registry and the other directories, is in [RELEASING.md](RELEASING.md).

## Licence

The files in this repo are [MIT](LICENSE). The directory data the server returns isn't — that's covered by the [Findabis Terms](https://findabis.com/policies/terms). And the Findabis name and logo are ours, so please don't use them as your own.

<br/>

<div align="center">

<img src="assets/mascot.gif" alt="The Findabis cat, sitting and flicking its tail" width="96">

<sub>Made in the UK by <a href="https://findabis.com">Findabis</a> · say hi to the cat 🐾</sub><br/>
<sub>Findabis Ltd · Company no. 16806797 · ICO ZC265580 · <a href="CHANGELOG.md">Changelog</a></sub>

</div>
