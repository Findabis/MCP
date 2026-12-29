import { EVERYDAY_TOPICS } from './everyday';
import { PRESCRIBING_TOPICS } from './prescribing';
import { SERVICE_TOPICS } from './services';
import type { KnowledgeTopic } from './types';

export type { KnowledgeSource, KnowledgeTopic } from './types';
export { NOT_LEGAL_ADVICE } from './types';

/**
 * Every explainer `explain_topic` serves, in the order its topic list reads: getting a prescription, living with one,
 * and when a service does not work out. Travelling abroad is not here: get_travel_rules answers it from the checked,
 * per-country travel guide.
 */
export const KNOWLEDGE_TOPICS: KnowledgeTopic[] = [...PRESCRIBING_TOPICS, ...EVERYDAY_TOPICS, ...SERVICE_TOPICS];

export const TOPIC_KEYS = KNOWLEDGE_TOPICS.map((t) => t.key) as [string, ...string[]];

export const knowledgeTopic = (key: string): KnowledgeTopic | undefined => KNOWLEDGE_TOPICS.find((t) => t.key === key);
