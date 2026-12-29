/**
 * What every MCP endpoint answers the same way (the Findabis MCP at findabis.com/api/mcp, and each business's own at
 * <its domain>/api/mcp — server/mcp/site): CORS open (`*`, never credentials: everything served is public data a
 * browser could read off the website, and a browser-based MCP client needs the preflight to reach it at all), the
 * rate-limit refusal with its headers, and the 405 a stateless server gives a client opening an SSE stream.
 */

export const CORS_HEADERS: Record<string, string> = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, Mcp-Session-Id, Mcp-Protocol-Version, Last-Event-ID',
    'Access-Control-Expose-Headers':
        'Mcp-Session-Id, Mcp-Protocol-Version, RateLimit-Limit, RateLimit-Remaining, Retry-After',
    'Access-Control-Max-Age': '86400',
};

export function withCors(response: Response): Response {
    for (const [name, value] of Object.entries(CORS_HEADERS)) response.headers.set(name, value);
    return response;
}

export const notFound = () => new Response('Not Found', { status: 404 });

/** The CORS preflight a browser sends before its first POST */
export const preflight = () => withCors(new Response(null, { status: 204 }));

/** A client opening the server-to-client SSE stream: the spec's answer from a server that offers none */
export const noSseStream = () =>
    withCors(
        new Response('Method Not Allowed: this server offers no SSE stream; POST to it.', {
            status: 405,
            headers: { Allow: 'POST' },
        }),
    );

export const wantsSse = (request: Request) => request.headers.get('accept')?.includes('text/event-stream') ?? false;

export type RateGate = { limit: number; resetAt: Date };

export const rateLimited = (gate: RateGate) =>
    withCors(
        Response.json(
            { error: 'Rate limit exceeded', limit: gate.limit, resetAt: gate.resetAt.toISOString() },
            {
                status: 429,
                headers: {
                    'Retry-After': String(Math.max(1, Math.ceil((gate.resetAt.getTime() - Date.now()) / 1000))),
                    'RateLimit-Limit': String(gate.limit),
                    'RateLimit-Remaining': '0',
                },
            },
        ),
    );
