import { db } from '@/server/db';
import { entityFaqs } from '@/server/utils/seoData';
import { plainText } from '@/utils/jsonLd/shared';

export type PageFaq = { question: string; answer: string; aiAssisted: boolean };

/** A page's FAQs as every get_ tool gives them: at most five, plain text, the AI-assisted label kept (E4) */
export function toPageFaqs(rows: Record<string, unknown>[]): PageFaq[] {
    return rows.slice(0, 5).flatMap((f) =>
        typeof f.question === 'string' && f.question
            ? [
                  {
                      question: f.question,
                      answer: plainText(String(f.answer ?? ''), 300) || '',
                      aiAssisted: Boolean(f.aiAssisted),
                  },
              ]
            : [],
    );
}

/**
 * The FAQs the public page of a business shows (`entityFaqs`, the table keyed by entity type). The row id is a key for
 * the lookup and nothing more: it never reaches the answer. A failed read is no FAQs, never a failed tool.
 */
export async function entityPageFaqs(entityType: string, id: unknown): Promise<PageFaq[]> {
    if (typeof id !== 'string' || !id) return [];
    try {
        return toPageFaqs(await entityFaqs(db, entityType, id));
    } catch {
        return [];
    }
}
