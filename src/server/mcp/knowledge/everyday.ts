import { KNOWLEDGE_REVIEWED_ON, type KnowledgeTopic, SOURCES } from './types';

/** Living with a prescription: driving, and work. Travelling abroad is get_travel_rules (the travel guide) */
export const EVERYDAY_TOPICS: KnowledgeTopic[] = [
    {
        key: 'driving',
        title: 'Driving with a prescribed cannabis medicine',
        summary: 'The THC limit in England, Scotland and Wales, the medical defence and its limits, impaired driving.',
        body: [
            'In England, Scotland and Wales it is an offence to drive with more than a set level of certain drugs in the blood (Road Traffic Act 1988, section 5A; in Scotland since 21 October 2019). For THC the limit is 2 micrograms per litre of blood.',
            'There is a medical defence to that offence when the medicine was lawfully prescribed and supplied, and it was taken as the prescriber and the manufacturer directed. The defence does not apply if the person ignored advice about how long to wait between taking it and driving.',
            'Driving while impaired by any drug, prescribed or not, is a separate offence (section 4). The section 5A limits do not apply in Northern Ireland. The MHRA’s guidance asks for these medicines’ dispensing labels to warn not to drive until you know how the medicine affects you.',
            'The NHS suggests keeping the medicine in its labelled pharmacy packaging with a copy of the prescription, to show it is prescribed. Questions about driving with a particular medicine are for the prescriber.',
        ],
        sources: [
            SOURCES.s5a,
            SOURCES.thcLimit,
            SOURCES.thcLimitScotland,
            SOURCES.drugDriving,
            SOURCES.mhraCbpm,
            SOURCES.nhs,
        ],
        reviewedOn: KNOWLEDGE_REVIEWED_ON,
        seeAlso: ['find_articles'],
        legal: true,
    },
    {
        key: 'work-and-drug-tests',
        title: 'Work and workplace drug tests',
        summary: 'What a prescription does and does not settle at work, drug tests, and the Equality Act.',
        body: [
            'A prescription makes possessing the medicine lawful. It does not settle an employer’s drug and alcohol policy or the rules of a safety-critical job.',
            'Someone taking a prescribed cannabis medicine is likely to test positive for THC in a workplace drug test. An occupational-health paper notes that a test cannot tell prescribed cannabis from street cannabis, and suggests employers check that a prescription is genuine; trade-body guidance suggests employers consider a prescribed medicine in their risk assessments.',
            'The Equality Act 2010 protects people from disability discrimination and can require reasonable adjustments, but it protects the disability, not a particular medicine. No HSE or ACAS guidance on prescribed cannabis at work had been published when this was written.',
        ],
        sources: [SOURCES.workHealth, SOURCES.cicWork, SOURCES.equality],
        reviewedOn: KNOWLEDGE_REVIEWED_ON,
        seeAlso: ['find_articles'],
        legal: true,
    },
];
