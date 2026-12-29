import { KNOWLEDGE_REVIEWED_ON, type KnowledgeTopic, SOURCES } from './types';

/** The route to a prescription: the law, what a clinic checks, what it asks for, and what it costs */
export const PRESCRIBING_TOPICS: KnowledgeTopic[] = [
    {
        key: 'how-prescribing-works',
        title: 'How medical cannabis prescribing works in the UK',
        summary: 'The law since 2018, who may prescribe, NHS and private routes, and how a prescription is dispensed.',
        body: [
            'Since 1 November 2018 cannabis-based products for medicinal use can be prescribed in England, Wales and Scotland; Northern Ireland has parallel rules. An unlicensed product may be prescribed only by, or under the direction of, a doctor on the GMC Specialist Register.',
            'NICE guideline NG144 says the first prescription should be made by a specialist with a special interest in the condition, and that later prescriptions may be issued by another prescriber under a shared-care agreement, under the direction of that specialist, once the condition is stable. That recommendation does not cover nabilone, Sativex or cannabidiol.',
            'Almost all prescribing is private: the NHS says very few people in England are likely to get an NHS prescription for medical cannabis. In the usual private route a clinic reviews the person’s medical records, a specialist consultation decides, and the prescription goes to a pharmacy, which dispenses the medicine and charges for it separately.',
            'A prescription for these medicines must be dispensed within 28 days of its date. Smoking a cannabis-based medicine is not permitted, and possession without a prescription remains an offence.',
        ],
        sources: [SOURCES.rescheduling, SOURCES.nice, SOURCES.nhs, SOURCES.mdr16],
        reviewedOn: KNOWLEDGE_REVIEWED_ON,
        seeAlso: ['find_clinics', 'find_pharmacies'],
        legal: true,
    },
    {
        key: 'what-a-specialist-checks',
        title: 'What a specialist looks at before prescribing',
        summary: 'What clinics commonly ask about, and how the regulator expects the decision to be reviewed.',
        body: [
            'No law sets a list of qualifying conditions. Each clinic sets its own rules, and only the specialist decides whether to prescribe for a particular person.',
            'Clinics commonly ask about the condition and how it was diagnosed; the treatments already tried, for how long and at what dose; current medicines, including any cannabis use; and safety questions such as heart, liver and kidney health, pregnancy, any history of psychosis or bipolar disorder, and past substance misuse. The clinicians’ society expects that in most cases at least two recognised treatments have been tried, and calls this not a strict legal requirement.',
            'The CQC says providers must have a process to scrutinise and ratify the decision to start a cannabis-based medicine, with at least two GMC specialist-registered doctors able to take part in that multidisciplinary review.',
            'This describes what clinics publish and what the regulator expects. It cannot tell anyone whether they would be prescribed.',
        ],
        sources: [SOURCES.mccs, SOURCES.cqc],
        reviewedOn: KNOWLEDGE_REVIEWED_ON,
        seeAlso: ['find_clinics', 'get_clinic'],
    },
    {
        key: 'records-to-bring',
        title: 'Medical records a clinic asks for',
        summary: 'Why clinics ask for the Summary Care Record or GP records, and what they show.',
        body: [
            'Clinics usually need a person’s medical records before or at the first consultation: the Summary Care Record or an equivalent summary from the GP practice, showing the diagnosis, the treatments tried and current medicines. The clinicians’ society says these records must be obtained before a cannabis-based medicine is prescribed.',
            // Owner and DPO to sign (audit of 2026-11-24): patients can upload documents to their account and share them
            // with a clinic (PatientDocument, DocumentShare), so Findabis does hold some records
            'Each clinic says what it needs on its own website or when someone signs up. The directory, and every answer here, shows no one’s records. Documents a patient uploads to their Findabis account are shared only with the clinics they choose.',
        ],
        sources: [SOURCES.mccs],
        reviewedOn: KNOWLEDGE_REVIEWED_ON,
        seeAlso: ['get_clinic'],
    },
    {
        key: 'costs',
        title: 'What it costs, and why it is mostly private',
        summary: 'The NHS position, and the two bills a private patient pays: the clinic and the pharmacy.',
        body: [
            'NICE recommends a small number of licensed cannabis-based medicines on the NHS for a few specific conditions, and recommends against offering them for chronic pain. NHS prescriptions for unlicensed cannabis-based products are very rare, so most people in the UK who are prescribed one pay privately.',
            'A private patient usually pays two separate bills. The clinic charges for consultations and reviews, sometimes with a membership or a prescription fee, and each clinic publishes its own fees. The medicine is dispensed and charged for by the pharmacy, with delivery on top where the pharmacy posts it.',
            'find_clinics and compare_providers show each clinic’s published fees and an estimate of year-one clinic fees, which never includes the medicine. The product figures Findabis shows the public name no pharmacy; per-pharmacy prices are shown only to patients and professionals with access.',
        ],
        sources: [SOURCES.nice, SOURCES.nhs],
        reviewedOn: KNOWLEDGE_REVIEWED_ON,
        seeAlso: ['find_clinics', 'compare_providers', 'get_directory_facts'],
    },
];
