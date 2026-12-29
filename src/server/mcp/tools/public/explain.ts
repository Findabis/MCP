import { z } from 'zod';
import { MEDICAL_DISCLAIMER } from '@/server/mcp/disclaimer';
import { KNOWLEDGE_TOPICS, knowledgeTopic, NOT_LEGAL_ADVICE, TOPIC_KEYS } from '@/server/mcp/knowledge';
import { McpToolError, type PublicMcpTool } from '@/server/mcp/registry';
import { toolCopy } from './summary';

export const explainOutput = {
    topic: z.string(),
    title: z.string(),
    text: z.string().describe('The explainer, plain text'),
    sources: z.array(z.object({ title: z.string(), url: z.string().url() })).describe('Cite these with the answer'),
    reviewedOn: z.string().describe('When every sentence was last checked against its sources, YYYY-MM-DD'),
    seeAlso: z.array(z.string()).describe('Tools that answer the follow-up questions'),
    otherTopics: z.array(z.string()),
    disclaimer: z.string(),
};

/**
 * Static, cited explainers (server/mcp/knowledge): how prescribing works, what a specialist checks, records, costs,
 * driving, work, changing clinic or pharmacy, shortages and complaints. No database and no input but a fixed topic,
 * so a model reads this fixed, cited text instead of answering from memory — and nothing here asks about, or
 * assesses, anyone's health.
 */
export const explainTopic: PublicMcpTool = {
    ...toolCopy('explain_topic'),
    inputSchema: { topic: z.enum(TOPIC_KEYS).describe('Which explainer.') },
    outputSchema: explainOutput,
    scopes: ['public'],
    handler: async ({ topic }: { topic: string }) => {
        const found = knowledgeTopic(topic);
        if (!found) throw new McpToolError(`No topic "${topic}". Topics: ${TOPIC_KEYS.join(', ')}.`);
        const structured = {
            topic: found.key,
            title: found.title,
            text: found.body.join('\n\n'),
            sources: found.sources.map((s) => ({ title: s.title, url: s.url })),
            reviewedOn: found.reviewedOn,
            seeAlso: found.seeAlso,
            otherTopics: KNOWLEDGE_TOPICS.filter((t) => t.key !== found.key).map((t) => t.key),
            // A topic that states the law says it is not legal advice, in the answer and the text (audit of 2026-11-24)
            disclaimer: found.legal ? `${NOT_LEGAL_ADVICE} ${MEDICAL_DISCLAIMER}` : MEDICAL_DISCLAIMER,
        };
        const text = [
            `${found.title} (checked ${found.reviewedOn})`,
            structured.text,
            `Sources:\n${structured.sources.map((s) => `  ${s.title}: ${s.url}`).join('\n')}`,
            found.seeAlso.length ? `See also: ${found.seeAlso.join(', ')}` : null,
            structured.disclaimer,
        ]
            .filter(Boolean)
            .join('\n\n');
        return { text, structured };
    },
};
