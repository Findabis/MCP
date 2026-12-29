import { plainText } from '@/utils/jsonLd/shared';

/**
 * The public MCP tells every model that no strain or product has published effects, medical uses or side effects on
 * Findabis (instructions.ts). The description a brand or grower wrote often does carry them ("Effects", "Best for",
 * "melts away stress"), so before a strain's, brand's or product's description reaches the model this takes them out:
 *
 * 1. Sections headed as effects, benefits, uses or "the vibe" are dropped whole, whether the heading is an `<h2>`–`<h4>`
 *    or the page's inline `<strong>Heading</strong><br>` / `<strong>Heading</strong>:` form.
 * 2. In what is left, any sentence with an effect or medical word is dropped.
 *
 * It errs towards dropping: a sentence about flavour that also says "relaxing" goes. What remains is appearance,
 * aroma, flavour, genetics and growing. The website keeps the full text; this is the MCP's own, stricter rule.
 */

const CLAIM_HEADING =
    /\b(effects?|benefits?|best(\s+used)?\s+for|ideal\s+for|perfect\s+for|the\s+vibe|vibe|medical|medicinal|therap\w*|uses?|feels?|feeling|experience|high|why\s+(people|patients)|who\s+is\s+it\s+for)\b/i;

const CLAIM_WORD =
    /\b(effects?|relax\w*|euphori\w*|uplift\w*|calm\w*|sooth\w*|sedat\w*|stress\w*|anxi\w*|mood|sleep\w*|insomnia|restful|pain\w*|relie\w*|tension|tranquil\w*|unwind\w*|wind(ing)?\s+down|energi\w*|focus\w*|creativ\w*|appetite|nausea|therap\w*|heal(s|ed|ing)?|benefit\w*|buzz\w*|(the|a|this|its)\s+high(?![- ](CBD|THC|yield\w*)\b)|head\s+rush|body\s+(high|buzz|calm)|chill(s|ed|ing|ax\w*)?|discomfort|treat\w*|symptom\w*|helps?\s+(with|you|to|patients|people)|ease[sd]?|easing|alleviat\w*|couch[- ]?lock|munchies|mellow|stoned)\b/i;

/** Medical claims in a dosage note: the note's own safety advice ("start low", "wait before more") stays */
const DOSAGE_CLAIM =
    /\b(pain\w*|sleep\w*|insomnia|anxi\w*|stress\w*|depress\w*|nausea|appetite|epilep\w*|seizure\w*|spasm\w*|arthritis|migraine\w*|treat\w*|symptom\w*|conditions?|relie\w*|heal\w*|cure\w*|therap\w*)\b/i;

const decode = (html: string) =>
    html
        .replace(/&nbsp;/gi, ' ')
        .replace(/&amp;/gi, '&')
        .replace(/&rsquo;|&lsquo;/gi, "'")
        .replace(/&ldquo;|&rdquo;/gi, '"');

/** Split the HTML into blocks, each with the heading that opens it (if any) and its own text */
function blocks(html: string): Array<{ heading: string | null; text: string }> {
    const marked = decode(html)
        .replace(/<h[1-6][^>]*>([\s\S]*?)<\/h[1-6]>/gi, '\n#H#$1\n')
        // An inline heading: a bold run at the start of a paragraph, followed by a break or a colon
        .replace(/<p[^>]*>\s*<(strong|b)>([^<]{1,60})<\/\1>\s*(:|<br\s*\/?>)/gi, '\n#H#$2\n')
        .replace(/<br\s*\/?>|<\/(p|li|div|ul|ol)>/gi, '\n');
    return marked
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) =>
            line.startsWith('#H#')
                ? {
                      heading: line
                          .slice(3)
                          .replace(/<[^>]+>/g, '')
                          .trim(),
                      text: '',
                  }
                : {
                      heading: null,
                      text: line
                          .replace(/<[^>]+>/g, ' ')
                          .replace(/\s+/g, ' ')
                          .trim(),
                  },
        );
}

/**
 * A full stop ends a sentence only when a space follows it, and nothing is ever dropped between two sentences: the
 * stop inside "2.5 mg" or "L.A. Kush" once lost what stood before it, so 2.5 mg of THC was sent out as 5 mg.
 */
const sentences = (text: string) => text.split(/(?<=[.!?])(?=\s)/);

/** A strain's, brand's or product's description with its effect and medical claims taken out, plain and capped */
export function withoutClaims(html: unknown, max: number): string | null {
    if (typeof html !== 'string' || !html.trim()) return null;
    let dropping = false;
    const kept: string[] = [];
    for (const block of blocks(html)) {
        if (block.heading !== null) {
            dropping = CLAIM_HEADING.test(block.heading);
            continue;
        }
        if (dropping) continue;
        const clean = sentences(block.text)
            .filter((sentence) => !CLAIM_WORD.test(sentence))
            .join('')
            .trim();
        if (clean) kept.push(clean);
    }
    return plainText(kept.join(' '), max) || null;
}

/** A dosage note with any sentence naming a condition or a medical outcome taken out */
export function dosageWithoutClaims(text: unknown, max: number): string | null {
    const plain = typeof text === 'string' ? plainText(text, 2000) : undefined;
    if (!plain) return null;
    const kept = sentences(plain)
        .filter((sentence) => !DOSAGE_CLAIM.test(sentence))
        .join('')
        .trim();
    return plainText(kept, max) || null;
}
