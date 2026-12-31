/** Turns what someone types ("https://www.YouTube.com/feed") into a bare domain, or null. */
export function toDomain(text: string): string | null {
  const host = text.trim().toLowerCase()
    .replace(/^[a-z]+:\/\//, "").replace(/^[^/]*@/, "").split(/[/?#:]/)[0]!
    .replace(/^\*?\./, "").replace(/^www\./, "").replace(/\.$/, "");
  return /^(?=.{3,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]*[a-z0-9]$/.test(host) ? host : null;
}

/** Reads a list separated by commas, spaces or new lines. */
export function parseSites(text: string): { sites: string[]; rejected: string[] } {
  const sites = new Set<string>();
  const rejected: string[] = [];
  for (const part of text.split(/[\s,]+/).filter(Boolean)) {
    const domain = toDomain(part);
    if (domain) sites.add(domain);
    else rejected.push(part);
  }
  return { sites: [...sites], rejected };
}
