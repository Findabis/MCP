import { z } from 'zod';
import {
    ACTION_LABEL,
    AUDIENCE_LABEL,
    eventDateLine,
    eventFirstDay,
    eventLastDay,
    eventPath,
    FORMAT_LABEL,
    type PublicEvent,
} from '@/utils/events';
import { absoluteUrl } from '@/utils/jsonLd/shared';

/**
 * An event as the public tools hand it over (`find_events`, `get_event`): the facts the card and the event's own page
 * show, built field by field from the one shape both kinds of event share (`PublicEvent`: ours, read on the
 * organiser's page, and a listed business's approved one). Nothing about who added it or who reviewed it has a slot.
 */
export const EVENT_AUDIENCES = ['PATIENTS', 'CLINICIANS', 'INDUSTRY', 'APPLICATION'] as const;
export const EVENT_FORMATS = ['IN_PERSON', 'ONLINE', 'BOTH'] as const;
const EVENT_ACTIONS = ['TICKETS', 'REGISTER_FREE', 'REGISTER_INTEREST', 'HOW_TO_JOIN'] as const;

/** Said with every answer: who runs it, where it is booked, and how old the facts are */
export const EVENT_NOTE =
    "Findabis is not the organiser and sells no tickets: an event is booked on its organiser's own page (`bookingUrl`). The facts are as they stood on `checkedOn`; a date, venue or price can change, so check the organiser's page before travelling. A listed event is not a recommendation to attend.";

const when = z.object({
    starts: z
        .string()
        .nullable()
        .describe('First day, YYYY-MM-DD (London calendar); null while the organiser has not announced the day'),
    ends: z.string().nullable().describe('Last day, YYYY-MM-DD, when it runs over more than one day; else null'),
    time: z.string().nullable().describe('Hours as the organiser states them, e.g. "from 6pm"'),
    text: z.string().describe('The date as the page prints it, e.g. "Thursday 25 February 2027"'),
});

export const eventRow = z.object({
    title: z.string(),
    slug: z.string(),
    url: z.string().url().describe('The event on Findabis, absolute'),
    organiser: z.string().describe('Who runs it; never Findabis'),
    summary: z.string(),
    audience: z
        .enum(EVENT_AUDIENCES)
        .describe('Who it is for: patients, clinicians, people in the industry, or by application'),
    format: z.enum(EVENT_FORMATS).describe('BOTH = in person and streamed online'),
    when,
    venue: z.string(),
    price: z.string().describe('As the organiser states it, e.g. "Free" or "From £20"'),
    priceNote: z.string().nullable().describe('A second price or place fact, e.g. "Healthcare staff £100"'),
    bookingAction: z.enum(EVENT_ACTIONS).describe("What the organiser's page offers: tickets, free registration…"),
    bookingUrl: z.string().url().describe("The organiser's own booking or sign-up page"),
    checkedOn: z.string().describe('YYYY-MM-DD: when these facts were last read or changed'),
});
export type EventRow = z.infer<typeof eventRow>;

export const eventListOutput = {
    results: z.array(eventRow),
    total: z.number().int().describe('How many events to come matched in all'),
    note: z.string(),
};

export const eventOutput = {
    ...eventRow.shape,
    ended: z.boolean().describe('True once its last day has passed: say it is over, never send anyone to it'),
    about: z.array(z.string()).describe('What the event is, a fact a paragraph'),
    attendance: z.string().describe('Who may come'),
    address: z.string().nullable().describe("The venue's postal address; null while not announced"),
    times: z.array(z.string()).describe("The day's fixed points"),
    tickets: z.array(z.object({ name: z.string(), price: z.string(), note: z.string().nullable() })),
    included: z.array(z.string()).describe('What a ticket includes, when the organiser says'),
    organiserProfile: z.object({
        name: z.string(),
        about: z.string(),
        url: z.string().url().describe("The organiser's own website or page about this event"),
        findabisUrl: z.string().url().nullable().describe('Its listing on Findabis, when a listed business runs it'),
    }),
    note: z.string(),
};
export type EventDetail = z.infer<z.ZodObject<typeof eventOutput>>;

export function toEventRow(event: PublicEvent): EventRow {
    const day = event.when.kind === 'day' ? event.when : null;
    const last = eventLastDay(event);
    return {
        title: event.title,
        slug: event.id,
        url: absoluteUrl(eventPath(event.id)),
        organiser: event.details.organiser.name,
        summary: event.summary,
        audience: event.audience,
        format: event.format,
        when: {
            starts: day ? eventFirstDay(event) : null,
            ends: day && last !== day.on ? last : null,
            time: day?.time ?? null,
            text: eventDateLine(event.when),
        },
        venue: event.venue,
        price: event.price,
        priceNote: event.extra ?? null,
        bookingAction: event.action,
        bookingUrl: event.bookingUrl,
        checkedOn: event.checkedOn,
    };
}

export function toEventDetail(event: PublicEvent, ended: boolean): EventDetail {
    const { details } = event;
    return {
        ...toEventRow(event),
        ended,
        about: [...details.about],
        attendance: details.attendance,
        address: details.address ?? null,
        times: [...(details.times ?? [])],
        tickets: details.tickets.map((t) => ({ name: t.name, price: t.price, note: t.note ?? null })),
        included: [...(details.included ?? [])],
        organiserProfile: {
            name: details.organiser.name,
            about: details.organiser.about,
            url: details.organiser.url,
            findabisUrl: details.organiser.page ? absoluteUrl(details.organiser.page) : null,
        },
        note: EVENT_NOTE,
    };
}

const whenWords = (row: EventRow) => (row.when.time ? `${row.when.text}, ${row.when.time}` : row.when.text);
const priceWords = (row: EventRow) => (row.priceNote ? `${row.price}; ${row.priceNote}` : row.price);

/** One event in a list: its day, place, who it is for and what it costs, then its page */
export const eventLine = (row: EventRow) =>
    `${row.title} [slug: ${row.slug}] — ${[
        whenWords(row),
        row.venue,
        AUDIENCE_LABEL[row.audience],
        FORMAT_LABEL[row.format],
        priceWords(row),
    ].join(' · ')}\n  ${row.url}`;

/** One event in full, as lines a model can quote */
export function renderEvent(event: EventDetail): string {
    const tickets = event.tickets.map((t) => `- ${t.name}: ${t.price}${t.note ? ` (${t.note})` : ''}`);
    const lines = [
        `${event.title}${event.ended ? ' (this event is over)' : ''}`,
        event.summary,
        `When: ${whenWords(event)}`,
        `Where: ${event.address ?? event.venue} (${FORMAT_LABEL[event.format]})`,
        `Who it is for: ${AUDIENCE_LABEL[event.audience]}. ${event.attendance}`,
        `Price: ${priceWords(event)}`,
        ...(tickets.length ? ['Tickets:', ...tickets] : []),
        ...(event.included.length ? [`Included: ${event.included.join('; ')}`] : []),
        ...(event.times.length ? [`Times: ${event.times.join('; ')}`] : []),
        ...event.about,
        `Organised by ${event.organiserProfile.name} (${event.organiserProfile.about}): ${event.organiserProfile.url}`,
        ...(event.organiserProfile.findabisUrl ? [`Its Findabis listing: ${event.organiserProfile.findabisUrl}`] : []),
        `${ACTION_LABEL[event.bookingAction]} on the organiser's page: ${event.bookingUrl}`,
        `On Findabis: ${event.url}`,
        `Facts as of ${event.checkedOn}.`,
    ];
    return `${lines.join('\n')}\n(${EVENT_NOTE})`;
}
