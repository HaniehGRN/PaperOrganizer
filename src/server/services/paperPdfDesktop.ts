import { parentPort, workerData } from 'node:worker_threads';
import { createRequire } from 'node:module';
import { dirname, join, sep } from 'node:path';
import { getDocument, Util } from 'pdfjs-dist/legacy/build/pdf.mjs';
import type { LayoutLine } from './paperMetadata.js';

const require = createRequire(import.meta.url);
const assets = dirname(require.resolve('pdfjs-dist/package.json'));
// PDF.js requires a trailing forward slash, including on Windows.
const assetPath = (folder: string) => join(assets, folder).split(sep).join('/') + '/';
const document = getDocument({
  data: workerData as Uint8Array,
  cMapUrl: assetPath('cmaps'),
  cMapPacked: true,
  standardFontDataUrl: assetPath('standard_fonts'),
  useSystemFonts: false,
  useWasm: false,
});
const maxText = 2 * 1024 * 1024;
try {
  const pdf = await document.promise;
  const { info } = await pdf.getMetadata().catch(() => ({ info: {} }));
  const metadata = Object.entries(info).flatMap(([key, value]) => typeof value === 'string' ? [`${key}: ${value}`] : []).join('\n');
  const pages: string[] = [];
  let length = 0;
  let layout: LayoutLine[] = [];
  for (let number = 1; number <= pdf.numPages && length < maxText; number += 1) {
    const page = await pdf.getPage(number);
    const viewport = page.getViewport({ scale: 1 });
    const { items } = await page.getTextContent();
    const lines: LayoutLine[] = [];
    let line: LayoutLine | undefined;
    let previousEnd = 0;
    for (const item of items) {
      if (!('str' in item)) continue;
      const transform = Util.transform(viewport.transform, item.transform);
      const x = transform[4] ?? 0;
      const y = transform[5] ?? 0;
      const height = item.height || Math.hypot(transform[2] ?? 0, transform[3] ?? 0);
      if (line && (Math.abs(line.y - y) > Math.max(2, height * .35) || x < line.x - 3)) {
        lines.push(line);
        line = undefined;
      }
      if (!line) line = { text: '', x, y, height };
      if (x > previousEnd + Math.max(1, height * .16) && line.text && !/\s$/.test(line.text)) line.text += ' ';
      line.text += item.str;
      line.height = Math.max(line.height, height);
      previousEnd = x + item.width;
      if (item.hasEOL) {
        lines.push(line);
        line = undefined;
      }
    }
    if (line) lines.push(line);
    if (number === 1) layout = lines.filter(value => value.text.trim()).sort((a, b) => a.y - b.y || a.x - b.x);
    const text = lines.map(value => value.text.trim()).join('\n').slice(0, maxText - length);
    pages.push(text);
    length += text.length;
    page.cleanup();
  }
  parentPort?.postMessage({ text: pages.join('\n\n'), metadata, layout, pages: pdf.numPages });
} finally {
  await document.destroy();
}
