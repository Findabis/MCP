import { parseIpv4, parseIpv6 } from '@/utils/cloudflareIps';

/**
 * The addresses an AI provider's own servers call MCP servers from (docs/MCP_DISTRIBUTION_PLAN.md, blocker 1).
 *
 * Every person using the Findabis connector inside Claude arrives from one of a handful of Anthropic addresses, so
 * at the anonymous limit they all share one small bucket and one heavy user refuses the rest. A caller from a range
 * listed here keeps a bucket per address, with more room (`MCP_CONNECTOR_RATE_LIMIT`).
 *
 * Security: the address is `clientIp`'s — the TCP peer, or Cloudflare's header only when the request provably came
 * through Cloudflare — so a caller cannot claim a range by typing a header. The bigger bucket buys no data: the tools
 * and their answers are the anonymous ones. Add a range only from the provider's own published list, with the source
 * and the date; never from a client's `User-Agent` or `clientInfo`, which anyone can type.
 *
 * Anthropic: "Outbound IP addresses … for example, when making MCP tool calls to external servers",
 * https://platform.claude.com/docs/en/api/ip-addresses, read 2026-12-07. IPv4 only; no IPv6 is published.
 */
export const CONNECTOR_IPV4: readonly string[] = ['160.79.104.0/21', '153.61.208.0/20'];

type Range = { net: number; bits: number };

const ranges: Range[] = CONNECTOR_IPV4.flatMap((cidr) => {
    const [address, prefix] = cidr.split('/');
    const net = parseIpv4(address ?? '');
    const bits = Number(prefix);
    return net === null || !Number.isInteger(bits) || bits < 8 || bits > 32 ? [] : [{ net, bits }];
});

const inRange = (ip: number, range: Range) => ip >>> (32 - range.bits) === range.net >>> (32 - range.bits);

/** Whether the address is one a listed AI provider calls MCP servers from */
export function isConnectorIp(ip: string): boolean {
    const text = ip.trim();
    const v4 = parseIpv4(text);
    if (v4 !== null) return ranges.some((range) => inRange(v4, range));
    const v6 = parseIpv6(text);
    if (v6 === null) return false;
    // An IPv4 peer reported in IPv6 form (::ffff:a.b.c.d) is still that IPv4 peer
    const mapped = v6.slice(0, 5).every((group) => group === 0) && v6[5] === 0xffff;
    return mapped && ranges.some((range) => inRange((((v6[6] ?? 0) << 16) >>> 0) | (v6[7] ?? 0), range));
}
