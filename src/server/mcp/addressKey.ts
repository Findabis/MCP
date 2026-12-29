/**
 * The key an address is rate-limited under: an IPv6 address by its /64, which one subscriber usually holds whole, so
 * rotating through the low 64 bits buys no extra buckets; an IPv4 address (or an IPv4-mapped IPv6 one) as itself.
 * Shared by the public MCP (callerIdentity.ts) and Findabis for Business (business/limits.ts).
 */
export function addressKey(ip: string): string {
    const addr = (ip.split('%')[0] ?? ip).toLowerCase();
    if (!addr.includes(':')) return addr;
    if (addr.startsWith('::ffff:') && addr.includes('.')) return addr.slice(7);
    const compressed = addr.includes('::');
    const [head, tail = ''] = addr.split('::');
    const front = head ? head.split(':') : [];
    const back = compressed && tail ? tail.split(':') : [];
    const groups = compressed
        ? [...front, ...Array(Math.max(0, 8 - front.length - back.length)).fill('0'), ...back]
        : front;
    return `${groups
        .slice(0, 4)
        .map((g) => g.replace(/^0+(?=.)/, '') || '0')
        .join(':')}::/64`;
}
