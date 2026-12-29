import { KNOWLEDGE_REVIEWED_ON, type KnowledgeTopic, SOURCES } from './types';

/** When a service does not work out: changing clinic or pharmacy, a product out of stock, and complaints */
export const SERVICE_TOPICS: KnowledgeTopic[] = [
    {
        key: 'switching-clinic-or-pharmacy',
        title: 'Changing clinic or pharmacy',
        summary: 'Moving to another clinic (a transfer) or taking a prescription to a different pharmacy.',
        body: [
            'Patients choose their clinic and their pharmacy. Clinics on Findabis state whether they take transfers from another clinic; find_clinics with patientType TRANSFER, or get_clinic, shows what each publishes.',
            'A new clinic usually asks for the person’s medical records and the details of their current prescription, and its own specialist decides whether and what to prescribe: a transfer is not automatic.',
            'A prescription can be taken to any pharmacy able to dispense it. find_pharmacies shows the pharmacies on Findabis, with their delivery and collection options.',
        ],
        sources: [SOURCES.mccs, SOURCES.nhs],
        reviewedOn: KNOWLEDGE_REVIEWED_ON,
        seeAlso: ['find_clinics', 'find_pharmacies', 'compare_providers'],
    },
    {
        key: 'shortages',
        title: 'When a prescribed product is out of stock',
        summary: 'Why a pharmacy cannot swap a product, and what the regulator advises pharmacies to do instead.',
        body: [
            'A prescription for a cannabis-based medicine names the exact product, and a pharmacist cannot swap it for a different one: changing the product needs a new prescription from the prescriber.',
            'When a product is unavailable, the GPhC’s advice to pharmacies is to check with the manufacturer, contact the prescriber to consider alternatives together, or check whether another pharmacy can supply it. Delays, often over stock, were the most common dispensing concern in the GPhC’s 2025 review.',
            'Findabis shows stock only to patients and professionals with access, never in public, so no answer here says whether a product is in stock.',
        ],
        sources: [SOURCES.mdr15, SOURCES.mdr16, SOURCES.gphcReview],
        reviewedOn: KNOWLEDGE_REVIEWED_ON,
        seeAlso: ['find_pharmacies', 'get_product'],
        legal: true,
    },
    {
        key: 'complaints',
        title: 'Complaints about a clinic, pharmacy or prescriber',
        summary: 'The provider’s own procedure first, then the regulators for clinics, pharmacies and professionals.',
        body: [
            'A complaint usually starts with the provider’s own complaints procedure.',
            'Clinics are regulated by the CQC in England, Healthcare Improvement Scotland, Healthcare Inspectorate Wales and the RQIA in Northern Ireland. Pharmacies are regulated by the GPhC in Great Britain and the Pharmaceutical Society of Northern Ireland. A concern about a doctor goes to the GMC, and one about a nurse, including a nurse prescriber, to the NMC.',
            'The Parliamentary and Health Service Ombudsman looks at complaints about NHS care in England that the NHS has not resolved; care paid for privately is outside it.',
            'A suspected side effect, or a product that seems faulty, can be reported to the MHRA’s Yellow Card scheme: the MHRA’s guidance on cannabis-based medicines asks for every suspected reaction to be reported, including when a medicine did not work.',
        ],
        sources: [SOURCES.cqc, SOURCES.gphc, SOURCES.gmc, SOURCES.nmc, SOURCES.phso, SOURCES.mhraCbpm],
        reviewedOn: KNOWLEDGE_REVIEWED_ON,
        seeAlso: ['get_clinic', 'get_pharmacy'],
        legal: true,
    },
];
