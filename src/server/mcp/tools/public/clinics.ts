import { z } from 'zod';
import type { PublicMcpTool } from '@/server/mcp/registry';
import { summarise } from '@/server/mcp/registry';
import { closedLast } from '@/utils/permanentlyClosed';
import { MATCH_SORT, type MatchSort } from '@/utils/searchOrder';
import { publicCaller } from './caller';
import { byRatingRow, type ClinicRow, clinicLine, scenarioFor, toClinicRow } from './clinicRow';
import {
    matchCondition,
    nearInput,
    nearNote,
    noMatchHint,
    pastWideRead,
    radiusInput,
    sites,
    WIDE_PAGE,
    windowNote,
} from './nearby';
import { clinicListOutput, patientTypeEnum } from './outputs';
import { limitInput, offsetInput, pageInput } from './paging';
import { excludesPatientType, type PatientType } from './patientTypes';
import { toolCopy } from './summary';

const CQC = ['GOOD_OR_BETTER', 'OUTSTANDING', 'GOOD', 'REQUIRES_IMPROVEMENT', 'NOT_RATED'] as const;
const MODES = ['ONLINE', 'IN_PERSON', 'PHONE'] as const;

/** A clinic set to BOTH offers online and in person */
const offers = (r: ClinicRow, mode: (typeof MODES)[number]) =>
    r.consultationTypes.includes(mode) || (mode !== 'PHONE' && r.consultationTypes.includes('BOTH'));

const byFees = (desc: boolean) => (a: ClinicRow, b: ClinicRow) => {
    if (a.firstYearClinicFees == null) return b.firstYearClinicFees == null ? 0 : 1;
    if (b.firstYearClinicFees == null) return -1;
    return desc ? b.firstYearClinicFees - a.firstYearClinicFees : a.firstYearClinicFees - b.firstYearClinicFees;
};

/** This tool's sorts the directory query does itself, over every clinic, not one window of them */
const SERVER_SORT: Record<string, MatchSort | 'az' | 'za' | 'priceLowHigh' | 'priceHighLow' | 'rating'> = {
    // A query with no sort asked for: the closest name first, ties A to Z, with no payment effect (utils/searchOrder)
    closest: MATCH_SORT,
    za: 'za',
    cheapest: 'priceLowHigh',
    dearest: 'priceHighLow',
    rating: 'rating',
};

export const findClinics: PublicMcpTool = {
    ...toolCopy('find_clinics'),
    inputSchema: {
        query: z.string().max(120).optional().describe('Clinic name.'),
        near: nearInput,
        radiusMiles: radiusInput,
        condition: z
            .string()
            .max(120)
            .optional()
            .describe('A condition the clinic\'s policy lists, e.g. "chronic pain", "PTSD".'),
        consultationType: z.enum(MODES).optional().describe('Consultation type.'),
        cqc: z.enum(CQC).optional().describe('CQC rating.'),
        maxFirstConsultationFee: z.number().positive().optional().describe('Max first-consultation fee, GBP.'),
        acceptingPatients: z.boolean().optional().describe('Accepting patients only.'),
        patientType: patientTypeEnum.optional().describe('Clinics taking this patient type; prices year one for it.'),
        sort: z
            .enum(['distance', 'az', 'za', 'cheapest', 'dearest', 'rating'])
            .optional()
            .describe(
                'cheapest/dearest = year-one clinic fees; rating = best reviewed first (average, then review count; unrated last). Default distance with `near`, closest match with `query`, else az.',
            ),
        limit: limitInput,
        offset: offsetInput,
        page: pageInput,
    },
    outputSchema: clinicListOutput,
    scopes: ['public'],
    handler: async (input, ctx) => {
        const { query, near, radiusMiles, consultationType, cqc, maxFirstConsultationFee, acceptingPatients } = input;
        const patientType = input.patientType as PatientType | undefined;
        const limit = input.limit ?? 10;
        const offset = input.offset ?? 0;
        const page = input.page ?? 1;
        const search = query?.trim() || undefined;
        const sort = input.sort ?? (near ? 'distance' : search ? 'closest' : 'az');
        const condition = matchCondition(input.condition);
        const api = await publicCaller(ctx);
        // Cheapest and dearest are the directory's own fee sorts, so the window holds the cheapest clinics of all, not
        // the first 60 by name; the rows are then ordered by this tool's own fee rule. Near a place, distance decides.
        const res: any = await api.clinic.getPagedClinics({
            sort: SERVER_SORT[sort] ?? 'az',
            search,
            countryCode: ctx.countryCode ?? 'GB',
            perPage: WIDE_PAGE,
            page,
            ...(near ? { near, radius: radiusMiles } : {}),
            ...(cqc ? { cqcFilter: cqc } : {}),
            ...(condition ? { condition } : {}),
            ...(acceptingPatients ? { eligibilityStatus: 'active' as const } : {}),
            ...(patientType ? { scenario: scenarioFor(patientType) } : {}),
        });
        const scenario = scenarioFor(patientType);
        let rows = sites(res.items ?? [])
            .filter((c) => !patientType || !excludesPatientType(c, patientType))
            .map((c) => toClinicRow(c, scenario))
            .filter((r) => !consultationType || offers(r, consultationType))
            .filter(
                (r) =>
                    maxFirstConsultationFee == null ||
                    (r.initialConsultationFee ?? Infinity) <= maxFirstConsultationFee,
            );
        if (sort === 'cheapest' || sort === 'dearest') rows = [...rows].sort(byFees(sort === 'dearest'));
        // Near a place the query orders by distance; best rated then re-orders that nearby window
        if (sort === 'rating' && near) rows = [...rows].sort(byRatingRow);
        // Re-sorting a window must not lift a closed clinic above an open one (utils/permanentlyClosed)
        rows = closedLast(rows);
        const results = rows.slice(offset, offset + limit);
        const notes = [
            nearNote(near, res.near),
            input.condition && !condition
                ? `"${input.condition}" is not a condition clinics publish; ignored. Use one of the listed values.`
                : null,
            windowNote(Number(res.total ?? 0), page, 'clinics'),
            results.some((r) => r.firstYearClinicFees != null)
                ? 'Year-one figures are clinic fees only, never medicine.'
                : null,
        ].filter(Boolean);
        const note = notes.length ? notes.join(' ') : undefined;
        const hint = results.length
            ? 'Raise `limit` (max 25), or narrow with `radiusMiles` or a filter.'
            : noMatchHint({
                  near,
                  radiusMiles,
                  filters: [condition, consultationType, cqc, maxFirstConsultationFee, acceptingPatients, patientType],
              });
        const text =
            pastWideRead(offset, rows.length, Number(res.total ?? 0), page) ??
            summarise(results.map(clinicLine), rows.length, hint, offset);
        const next = results.length
            ? '\nNext: get_clinic slug=… for one in full, or compare_providers for side by side.'
            : '';
        return {
            text: `${text}${note ? `\n${note}` : ''}${next}`,
            structured: {
                results,
                total: rows.length,
                directoryTotal: Number(res.total ?? rows.length),
                page,
                ...(note ? { note } : {}),
            },
        };
    },
};
