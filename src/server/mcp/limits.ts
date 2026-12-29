/** Public MCP rate limits; the /docs MCP section quotes them, so keep one source */

/** Anonymous callers, per IP */
export const MCP_RATE_LIMIT = { windowMs: 60_000, max: 60 } as const;

/** Callers presenting an API token, per token — a named caller gets more room and a kill switch */
export const MCP_KEYED_RATE_LIMIT = { windowMs: 60_000, max: 300 } as const;

/**
 * Anonymous callers arriving from an AI provider's own published MCP addresses (connectorRanges.ts), per address: one
 * address there is many people, so it gets more room. Still a ceiling, and it buys no data.
 */
export const MCP_CONNECTOR_RATE_LIMIT = { windowMs: 60_000, max: 600 } as const;

/**
 * Requests presenting a token, per address (an IPv6 address by its /64), charged before the token is looked up: a
 * ceiling on database lookups for made-up tokens, roomy enough for several keyed callers behind one address.
 */
export const MCP_BEARER_ADDRESS_LIMIT = { windowMs: 60_000, max: 600 } as const;
