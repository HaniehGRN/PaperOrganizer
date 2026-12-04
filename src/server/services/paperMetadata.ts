// Bibliographic text is kept local and restricted to the paper's front matter.
const tidy = (text: string) => text.replace(/\s+/g, ' ').trim();
const unique = (values: string[]) => {
  const seen = new Set<string>();
  return values.filter(value => {
    const key = value.toLocaleLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};
const nonAuthor = /\b(?:university|department|institute|laborator(?:y|ies)|school|faculty|hospital|college|centre|center|research|journal|press|publisher|reports|communications|received|accepted|published|copyright|abstract|keywords|correspondence|corresponding|email|address|orcid|science|article|volume|review|microsoft|acrobat|latex|elsevier|springer|united states|united kingdom)\b|@|https?:|\d{4}/i;
const particles = /^(?:de|del|della|da|das|do|dos|di|du|la|le|van|von|der|den|ter|bin|ibn|al|el)$/i;

export function parseAuthors(value: string): string[] {
  const normalized = value.replace(/[^\S\n]{3,}|\t/g, ';').replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹ᵃᵇᶜᵈᵉᶠ*∗†‡§✉✱]+/gu, '')
    .replace(/([\p{L}.])[ \t]+[a-f](?=\s*[,;&]|\s*$)/gu, '$1')
    .replace(/\b(?:Ph\.?D\.?|M\.?D\.?)\b/gi, '').replace(/\d+/g, '')
    .replace(/\s*[&]\s*|\s+and\s+/gi, ';');
  const names: string[] = [];
  for (const group of normalized.split(/;|\n/)) {
    const parts = group.split(',').map(tidy).filter(Boolean);
    // Bibliographic metadata often uses "surname, given name" per semicolon-separated author.
    if (parts.length === 2 && !parts[0]!.includes(' ') && parts[1]!.split(/\s+/).length <= 3) {
      names.push(`${parts[1]} ${parts[0]}`);
    } else names.push(...parts);
  }
  return unique(names.map(name => tidy(name.normalize('NFKC').replace(/^[\s,.-]+|[\s,]+$/g, ''))).filter(name => {
    if (nonAuthor.test(name) || name.length > 200 || /\d|[:=()[\]{}]/.test(name)) return false;
    const words = name.split(/\s+/);
    return words.length >= 2 && words.length <= 8 && words.every(word => particles.test(word) ||
      /^(?:Jr\.?|Sr\.?|II|III|IV)$/.test(word) ||
      /^[\p{Lu}][\p{L}\p{M}.'’\-–]*$/u.test(word));
  }));
}

export type LayoutLine = { text: string; x: number; y: number; height: number };
const decodeXml = (value: string) => value.replace(/&#(x[0-9a-f]+|\d+);|&(amp|lt|gt|quot|apos);/gi, (entity, number: string | undefined) => {
  if (number) {
    const code = number.startsWith('x') ? parseInt(number.slice(1), 16) : Number(number);
    return code <= 0x10ffff ? String.fromCodePoint(code) : '';
  }
  return ({ '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&apos;': "'" } as Record<string, string>)[entity] ?? entity;
});
const coordinate = (attributes: string, key: string) => Number(attributes.match(new RegExp(`${key}="([\\d.]+)"`))?.[1]);

export function readFirstPage(xml: string): LayoutLine[] {
  const page = xml.match(/<page\b[^>]*>([\s\S]*?)<\/page>/)?.[1] ?? '';
  const lines: LayoutLine[] = [];
  for (const match of page.matchAll(/<line\b([^>]*)>([\s\S]*?)<\/line>/g)) {
    const attributes = match[1]!;
    const y = coordinate(attributes, 'yMin');
    const height = coordinate(attributes, 'yMax') - y;
    const words = [...match[2]!.matchAll(/<word\b([^>]*)>([\s\S]*?)<\/word>/g)];
    const heights = words.map(word => coordinate(word[1]!, 'yMax') - coordinate(word[1]!, 'yMin')).filter(Number.isFinite).sort((a, b) => a - b);
    const typicalHeight = heights[Math.floor(heights.length / 2)] ?? height;
    const text = tidy(words.filter(word => {
      const token = decodeXml(word[2]!);
      const size = coordinate(word[1]!, 'yMax') - coordinate(word[1]!, 'yMin');
      return !(size < typicalHeight * .8 && /^[a-z\d,*†‡]+$/.test(token));
    }).map(word => decodeXml(word[2]!)).join(' '));
    if (text && Number.isFinite(y) && Number.isFinite(height)) {
      lines.push({ text, x: coordinate(attributes, 'xMin') || 0, y, height });
    }
  }
  return lines.sort((a, b) => a.y - b.y || a.x - b.x);
}

export function authorsFromText(text: string, title?: string): string[] {
  const lines = text.split('\f')[0]!.slice(0, 10000).split(/\r?\n/).map(line => line.trim());
  let start = 0;
  if (title) {
    const titleWords = title.toLowerCase().split(/\s+/).slice(-4).join(' ');
    const at = lines.findIndex(line => line.toLowerCase().includes(titleWords));
    if (at >= 0) start = at + 1;
  }
  const authors: string[] = [];
  for (const line of lines.slice(start, start + 35)) {
    if (/^(?:abstract|introduction|key\s*words|index terms)\b/i.test(line)) break;
    // All-caps mastheads and running titles precede the actual author block.
    if (!authors.length && line === line.toUpperCase() && !/[,;&]/.test(line)) continue;
    const found = parseAuthors(line);
    if (found.length) authors.push(...found);
    else if (authors.length && line && !nonAuthor.test(line)) break;
  }
  return unique(authors);
}

export function extractKeywords(text: string, metadata: string): string[] {
  const lines = text.slice(0, 30000).replace(/\f/g, '\n').split(/\r?\n/);
  const start = lines.findIndex(line => /^\s*(?:key\s*words|index\s+terms)\b/i.test(line));
  let values = '';
  if (start >= 0) {
    const first = lines[start]!.replace(/^\s*(?:key\s*words|index\s+terms)\s*[:.—–-]?\s*/i, '');
    const collected = first ? [first] : [];
    for (const line of lines.slice(start + 1, start + 13)) {
      const trimmed = tidy(line);
      if (!trimmed) { if (collected.length) break; else continue; }
      if (/^(?:(?:\d+(?:\.\d+)*\.?|[IVX]+\.)\s+)?(?:abstract|introduction|background|methods?|results|discussion|conclusions?|references|received|accepted|published|copyright)\b/i.test(trimmed)) break;
      if (trimmed.length > 140 || /[.!?]\s+[A-Z]/.test(trimmed)) break;
      collected.push(trimmed);
    }
    // Unseparated vertical lists have one phrase per line. Wrapped delimited lists join lines.
    values = collected.some(line => /[,;•●·|]/.test(line)) ? collected.join('\n') : collected.join(';');
  }
  const parse = (input: string) => unique(input.normalize('NFKC').replace(/-\s*\n\s*/g, '').split(/[,;•●·|]/)
    .map(word => tidy(word.replace(/^[\s:—–-]+|[\s.;]+$/g, '')))
    .filter(word => word.length >= 2 && word.length <= 100 && word.split(/\s+/).length <= 8 &&
      /\p{L}/u.test(word) && !/@|https?:|copyright/i.test(word))).slice(0, 20);
  const explicit = parse(values);
  if (explicit.length) return explicit;
  const meta = metadata.match(/^Keywords:[ \t]*([^\r\n]*)/im)?.[1] ?? '';
  if (/^(?:latex|pdf|untitled|microsoft)/i.test(meta)) return [];
  return parse(meta);
}
