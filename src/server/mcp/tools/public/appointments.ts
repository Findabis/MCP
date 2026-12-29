import { z } from 'zod';
import { pageUrl } from '@/server/mcp/links';
import type { PublicMcpTool } from '@/server/mcp/registry';
import { McpToolError } from '@/server/mcp/registry';
import { isPermanentlyClosed } from '@/utils/permanentlyClosed';
import { publicCaller } from './caller';
import { slugInput } from './listing';
import { nearInput, nearNote, radiusInput, sites } from './nearby';
import { toolCopy } from './summary';

/**
 * The next free consultation times at up to six clinics (docs/MCP_BUSINESS_PLAN.md A8, round 2): the clinic page's own
 * desk diary (`consultation.nextAvailableSlots` — times and types only, never a name, a doctor or a price), read for
 * the clinics named by slug or the nearest to a place. A service fact, like opening hours.
 *
 * Read-only: nothing is booked or held here. Booking happens on the clinic's own page, signed in. Whether someone new
 * may book straight away is the clinic's published switch; where it is off the clinic verifies the patient first, and
 * the answer says so rather than implying an appointment is theirs to take. Nobody is assessed.
 */

/** Each clinic costs two reads; six keeps one call near what compare_providers already costs */
const MAX_CLINICS = 6;
const TIMES_EACH = 3;

const MODES = ['ONLINE', 'IN_PERSON', 'PHONE'] as const;

const clinicTimes = z.object({
    name: z.string(),
    slug: z.string(),
    url: z.string().nullable(),
    selfBooking: z.boolean().describe('The clinic takes bookings on its Findabis page'),
    newPatientsCanBook: z
        .boolean()
        .describe('Someone new may book a first consultation directly; false = the clinic verifies you first'),
    nextTimes: z.array(z.object({ start: z.string().describe('ISO 8601'), type: z.string() })),
});

const outputSchema = {
    asOf: z.string(),
    clinics: z.array(clinicTimes),
    missing: z.array(z.string()).describe('Slugs with no such clinic'),
    note: z.string(),
};

const NOTE =
    "Free times from each clinic's own diary at the moment asked; they change by the minute and nothing is held. Book on the clinic's page, signed in. Where new patients cannot book directly, the clinic checks eligibility first. A clinician decides whether to prescribe.";

const ukTime = (iso: string) =>
    new Date(iso).toLocaleString('en-GB', {
        timeZone: 'Europe/London',
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
    });

const typeWord = (type: string) => type.toLowerCase().replace(/_/g, ' ');

type Times = z.infer<typeof clinicTimes>;
type Diary = { bookable: boolean; slots: Array<{ startTime: Date | string; type: string }> };

function line(c: Times): string {
    if (!c.selfBooking) return `${c.name} — no online booking on Findabis; contact the clinic · ${c.url ?? ''}`;
    const who = c.newPatientsCanBook ? 'new patients can book' : 'the clinic verifies new patients before booking';
    const times = c.nextTimes.length
        ? c.nextTimes.map((t) => `${ukTime(t.start)} (${typeWord(t.type)})`).join('; ')
        : 'no free time in the next three weeks';
    return `${c.name} — ${times} · ${who} · ${c.url ?? ''}`;
}

/** Earliest free time first; clinics with no time after them; clinics with no online booking last */
const order = (a: Times, b: Times) => {
    const at = (c: Times) => (c.nextTimes[0] ? new Date(c.nextTimes[0].start).getTime() : c.selfBooking ? 8e15 : 9e15);
    return at(a) - at(b);
};

export const findAppointments: PublicMcpTool = {
    ...toolCopy('find_appointments'),
    inputSchema: {
        slugs: z.array(slugInput).min(1).max(MAX_CLINICS).optional().describe('1-6 clinic slugs from find_clinics.'),
        near: nearInput,
        radiusMiles: radiusInput,
        consultationType: z.enum(MODES).optional().describe('Only times of this type.'),
    },
    outputSchema,
    scopes: ['public'],
    handler: async ({ slugs, near, radiusMiles, consultationType }, ctx) => {
        if (!slugs?.length && !near) {
            throw new McpToolError('Give `slugs` (from find_clinics) or `near` (a UK postcode or town).');
        }
        const api = await publicCaller(ctx);
        let wanted: string[] = [...new Set<string>((slugs ?? []).map((s: string) => s.toLowerCase()))];
        let placed: string | null = null;
        if (!wanted.length) {
            const res: any = await api.clinic.getPagedClinics({
                sort: 'az',
                countryCode: ctx.countryCode ?? 'GB',
                perPage: 60,
                page: 1,
                near,
                radius: radiusMiles,
            });
            placed = nearNote(near, res.near);
            // A permanently closed clinic is never offered as somewhere to book (utils/permanentlyClosed)
            wanted = sites(res.items ?? [])
                .filter((c) => !isPermanentlyClosed(c))
                .map((c) => (typeof c.slug === 'string' ? c.slug.toLowerCase() : null))
                .filter((slug): slug is string => Boolean(slug))
                .slice(0, MAX_CLINICS);
        }
        const pages = await Promise.all(
            wanted.map((slug) =>
                api.clinic.getClinicBySlug({ slugOrId: slug }).then(
                    (row: any) => (row?.slug?.toLowerCase() === slug ? row : null),
                    () => null,
                ),
            ),
        );
        const missing = wanted.filter((_, i) => !pages[i]);
        const found = pages.filter((row): row is NonNullable<typeof row> => row != null);
        const clinics: Times[] = await Promise.all(
            found.map(async (c: any) => {
                // The type is read from the diary itself: five mixed times filtered afterwards could all be the other
                // type at a clinic whose video and in-person hours overlap
                const diary: Diary = await api.consultation
                    .nextAvailableSlots({
                        clinicId: String(c.id),
                        count: 5,
                        ...(consultationType ? { type: consultationType } : {}),
                    })
                    .catch(() => ({ bookable: false, slots: [] }));
                const slots = diary.slots
                    .filter((slot) => !consultationType || slot.type === consultationType)
                    .slice(0, TIMES_EACH);
                return {
                    name: String(c.name),
                    slug: String(c.slug),
                    url: pageUrl('clinic', c.slug),
                    selfBooking: Boolean(diary.bookable),
                    newPatientsCanBook: Boolean(diary.bookable && c.acceptsNewPatientBookings === true),
                    nextTimes: slots.map((slot) => ({
                        start: new Date(slot.startTime).toISOString(),
                        type: String(slot.type),
                    })),
                };
            }),
        );
        clinics.sort(order);
        const lines = clinics.length ? clinics.map(line) : ['No clinic matched.'];
        const text = [
            ...lines,
            missing.length && slugs?.length ? `Not found: ${missing.join(', ')}` : '',
            placed ?? '',
            !slugs?.length && clinics.length === MAX_CLINICS
                ? `Read the ${MAX_CLINICS} nearest clinics; name others with \`slugs\`.`
                : '',
            NOTE,
        ]
            .filter(Boolean)
            .join('\n');
        return {
            text,
            structured: {
                asOf: new Date().toISOString(),
                clinics,
                missing: slugs?.length ? missing : [],
                note: NOTE,
            },
        };
    },
};
