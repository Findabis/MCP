import { z } from 'zod';
import { db } from '@/server/db';
import { McpToolError, type PublicMcpTool, summarise } from '@/server/mcp/registry';
import { listPublicEvents, publicEventBySlug } from '@/server/services/events/publicEvents';
import {
    eventFirstDay,
    eventHasEnded,
    eventLastDay,
    londonToday,
    type PublicEvent,
    upcomingEvents,
} from '@/utils/events';
import {
    EVENT_AUDIENCES,
    EVENT_NOTE,
    eventLine,
    eventListOutput,
    eventOutput,
    renderEvent,
    toEventDetail,
    toEventRow,
} from './eventShape';
import { slugInput } from './listing';
import { limitInput, offsetInput } from './paging';
import { toolCopy } from './summary';

/**
 * `/events` for a model (docs/EVENTS_PLAN.md): the events still to come, soonest first, through the one read the home
 * row, the page and the sitemap share (`services/events/publicEvents`), so a tool can never name an event the site
 * does not show to everyone. Ours were read on their organisers' pages; a listed business's own appears once Findabis
 * has approved it. The order is the date, the same for everyone: nothing here is sponsored or ranked.
 */
const UK = 'GB';
const dayInput = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'A day as YYYY-MM-DD');

const fold = (text: string) =>
    text
        .toLowerCase()
        .normalize('NFKD')
        .replace(/[^a-z0-9]+/g, ' ')
        .trim();

/** Every word of the query is somewhere in what the card says: title, organiser, summary, venue */
function matches(event: PublicEvent, query: string | undefined): boolean {
    const words = fold(query ?? '')
        .split(' ')
        .filter(Boolean);
    if (!words.length) return true;
    const said = ` ${fold([event.title, event.details.organiser.name, event.summary, event.venue].join(' '))} `;
    return words.every((word) => said.includes(word));
}

type FindArgs = {
    query?: string;
    audience?: (typeof EVENT_AUDIENCES)[number];
    format?: 'IN_PERSON' | 'ONLINE';
    from?: string;
    to?: string;
    limit?: number;
    offset?: number;
};

export const findEvents: PublicMcpTool = {
    ...toolCopy('find_events'),
    inputSchema: {
        query: z.string().max(100).optional().describe('Words from the event, its organiser or its town.'),
        audience: z
            .enum(EVENT_AUDIENCES)
            .optional()
            .describe('Who it is for. PATIENTS for a patient day; APPLICATION = by application only.'),
        format: z
            .enum(['IN_PERSON', 'ONLINE'])
            .optional()
            .describe('ONLINE finds what can be followed online; an event held both ways matches either.'),
        from: dayInput.optional().describe('Only events still running on or after this day, YYYY-MM-DD.'),
        to: dayInput.optional().describe('Only events that start on or before this day, YYYY-MM-DD.'),
        limit: limitInput,
        offset: offsetInput,
    },
    outputSchema: eventListOutput,
    scopes: ['public'],
    handler: async ({ query, audience, format, from, to, limit = 10, offset = 0 }: FindArgs, ctx) => {
        // Events are listed for the UK; a caller answering for another country (Abis, market.ts) gets none of them
        if (ctx.countryCode && ctx.countryCode !== UK) {
            const note = 'Findabis lists events in the UK only.';
            return { text: note, structured: { results: [], total: 0, note } };
        }
        const now = new Date();
        const matched = upcomingEvents(await listPublicEvents(db, now), londonToday(now)).filter(
            (event) =>
                matches(event, query) &&
                (!audience || event.audience === audience) &&
                (!format || event.format === format || event.format === 'BOTH') &&
                (!from || eventLastDay(event) >= from) &&
                (!to || eventFirstDay(event) <= to),
        );
        const results = matched.slice(offset, offset + limit).map(toEventRow);
        const text = summarise(
            results.map(eventLine),
            matched.length,
            'Narrow with `query`, `audience`, `format`, `from` or `to`; with no match, drop a filter: only events still to come are listed.',
            offset,
        );
        const next = results.length ? '\nNext: get_event slug=… for tickets, times, the address and who may come.' : '';
        return {
            text: `${text}${next}\n(${EVENT_NOTE})`,
            structured: { results, total: matched.length, note: EVENT_NOTE },
        };
    },
};

/** `/events/<slug>` in full. An event that is over is still answered, marked `ended`, as its page still opens for old links */
export const getEvent: PublicMcpTool = {
    ...toolCopy('get_event'),
    inputSchema: { slug: slugInput },
    outputSchema: eventOutput,
    scopes: ['public'],
    handler: async ({ slug }: { slug: string }) => {
        const event = await publicEventBySlug(db, slug.toLowerCase());
        if (!event) throw new McpToolError(`No event with slug "${slug}". Use find_events to find it.`);
        const structured = toEventDetail(event, eventHasEnded(event, londonToday(new Date())));
        return { text: renderEvent(structured), structured };
    },
};
