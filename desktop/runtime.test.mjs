import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { startDesktopServer } from './runtime.mjs';
import { migrateLibrary } from './migrations.mjs';

function examplePdf() {
  const stream = 'BT /F1 22 Tf 70 730 Td (Research Methods in Practice) Tj ET\n' +
    'BT /F1 12 Tf 70 690 Td (Abstract) Tj 0 -18 Td (This paper compares different research methods and discusses the implications of the findings for further research.) Tj ET';
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    `<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}\nendstream`,
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (const [index, object] of objects.entries()) {
    offsets.push(Buffer.byteLength(pdf));
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  }
  const start = Buffer.byteLength(pdf);
  pdf += `xref\n0 ${offsets.length}\n0000000000 65535 f \n`;
  for (const offset of offsets.slice(1)) pdf += `${String(offset).padStart(10, '0')} 00000 n \n`;
  return Buffer.from(pdf + `trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF\n`);
}

test('desktop serves the app and stores papers and PDFs without a separate runtime', async () => {
  const appPath = resolve('.');
  const dataPath = await mkdtemp(join(tmpdir(), 'Paper Organizer پیش‌نمایش '));
  let runtime;
  try {
    runtime = await startDesktopServer({ appPath, dataPath });
    const headers = runtime.headers;
    assert.equal((await fetch(runtime.origin + '/api/articles/catalog')).status, 403);
    const page = await fetch(runtime.origin + '/papers', { headers });
    assert.equal(page.status, 200);
    assert.match(await page.text(), /id="root"/);

    const example = examplePdf();
    const extract = await fetch(runtime.origin + '/api/articles/pdf-preview', {
      method: 'POST', headers: { ...headers, 'Content-Type': 'application/pdf' }, body: example,
    });
    assert.equal(extract.status, 200, await extract.clone().text());
    const { data: inspection } = await extract.json();
    assert.equal(inspection.pages, 1);
    assert.match(inspection.suggestions.title, /Research Methods in Practice/);
    assert.match(inspection.suggestions.abstract, /compares different research methods/);

    const saved = await fetch(runtime.origin + '/api/articles', {
      method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Saved from desktop', pdf: { name: 'paper.pdf', base64: example.toString('base64') } }),
    });
    assert.equal(saved.status, 201);
    const { data: paper } = await saved.json();
    const download = await fetch(runtime.origin + `/api/articles/${paper.id}/pdf`, { headers });
    assert.deepEqual(Buffer.from(await download.arrayBuffer()), example);
    await runtime.close();
    runtime = undefined;

    const databasePath = join(dataPath, 'library.db');
    migrateLibrary(databasePath, join(appPath, 'prisma', 'migrations'));
    const db = new DatabaseSync(databasePath);
    try {
      assert.equal(db.prepare('SELECT title FROM Article WHERE id = ?').get(paper.id).title, 'Saved from desktop');
      assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), []);
    } finally { db.close(); }
  } finally {
    await runtime?.close();
    await rm(dataPath, { recursive: true, force: true });
  }
});

test('a fresh desktop installation connects to Zotero and restores the synced library after restart', async (context) => {
  const appPath = resolve('.');
  const dataPath = await mkdtemp(join(tmpdir(), 'paper-zotero-'));
  const fetchLocal = globalThis.fetch;
  const upstreamPaths = [];
  context.mock.method(globalThis, 'fetch', async (url, options) => {
    const request = new URL(url);
    if (request.hostname !== 'api.zotero.org') return fetchLocal(url, options);
    upstreamPaths.push(request.pathname);
    assert.equal(options.headers['Zotero-API-Key'], 'example-key');
    if (request.pathname === '/keys/current') {
      return Response.json({ userID: 123, access: { user: { library: true } } });
    }
    const headers = { 'Total-Results': '1', 'Last-Modified-Version': '3' };
    if (request.pathname === '/users/123/collections') {
      return Response.json([{ key: 'COLLECT1', data: { name: 'Research Methods', parentCollection: false } }], { headers });
    }
    assert.equal(request.pathname, '/users/123/items/top');
    return Response.json([{
      key: 'ARTICLE1', data: { itemType: 'journalArticle', title: 'Paper from Zotero', collections: ['COLLECT1'] },
    }], { headers });
  });

  let runtime;
  try {
    runtime = await startDesktopServer({ appPath, dataPath });
    const connect = (site) => fetchLocal(runtime.origin + '/api/zotero/connection', {
      method: 'PUT',
      headers: { ...runtime.headers, 'Content-Type': 'application/json', 'Sec-Fetch-Site': site },
      body: JSON.stringify({ key: 'example-key' }),
    });
    assert.equal((await connect('same-site')).status, 403);
    assert.deepEqual(upstreamPaths, []);
    const invalid = await fetchLocal(runtime.origin + '/api/zotero/connection', {
      method: 'PUT', headers: { ...runtime.headers, 'Content-Type': 'application/json' }, body: '{"key":"example-key"',
    });
    assert.equal(invalid.status, 400);
    assert.doesNotMatch(await invalid.text(), /example-key/);
    const connected = await connect('same-origin');
    assert.equal(connected.status, 200, await connected.clone().text());
    assert.doesNotMatch(await connected.text(), /example-key/);
    const synced = await fetchLocal(runtime.origin + '/api/zotero/sync', { method: 'POST', headers: runtime.headers });
    assert.equal(synced.status, 200, await synced.clone().text());
    assert.deepEqual(upstreamPaths.sort(), ['/keys/current', '/users/123/collections', '/users/123/items/top']);
    await runtime.close();
    runtime = undefined;

    runtime = await startDesktopServer({ appPath, dataPath });
    const library = await fetchLocal(runtime.origin + '/api/zotero', { headers: runtime.headers });
    const { data } = await library.json();
    assert.equal(data.userId, '123');
    assert.equal(data.papers[0].data.title, 'Paper from Zotero');
    assert.equal(data.collections[0].data.name, 'Research Methods');
  } finally {
    await runtime?.close();
    await rm(dataPath, { recursive: true, force: true });
  }
});
