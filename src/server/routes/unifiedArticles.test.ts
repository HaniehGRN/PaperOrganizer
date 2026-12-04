import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Request, Response, NextFunction } from 'express';
import { articlesRouter } from './articles.js';
import { backupRouter } from './backup.js';
import { libraryMindMapRouter } from './libraryMindMap.js';
import { zoteroRouter } from './zotero.js';
import { prisma } from '../db.js';
import { resetDatabase } from '../../test/reset.js';
import { articleInput } from '../../shared/schemas.js';
import { createArticle, refreshZoteroArticle, updateArticle } from '../services/articles.js';

beforeEach(resetDatabase);
afterEach(() => vi.unstubAllGlobals());
async function call(path: string, method='GET', body?: unknown, query: Record<string, string> = {}): Promise<any> {
  const prefix = path.split('/')[1];
  const url = path.slice((prefix?.length ?? 0) + 1) || '/';
  const router = prefix === 'zotero' ? zoteroRouter : prefix === 'library-mind-map' ? libraryMindMapRouter :
    prefix === 'backup' ? backupRouter : articlesRouter;
  return new Promise((resolve,reject) => {
    const request = { method, url, originalUrl:url, query, body, headers:{}, get:()=>undefined } as unknown as Request;
    const response = {
      status:()=>response, set:()=>response, setHeader:()=>response,
      json:(value:{data:unknown})=>resolve(prefix === 'backup' && method === 'GET' ? value : value.data), end:()=>resolve(null),
    } as unknown as Response;
    const handle = router as unknown as { handle:(req:Request,res:Response,next:NextFunction)=>void };
    handle.handle(request,response,error=>reject(error ?? new Error('No matching route')));
  });
}

describe('shared Zotero and local article workspace', () => {
  it('connects with a personal API key and syncs papers without exposing the key', async () => {
    const key = 'zotero-test-key';
    const fetch = vi.fn(async (url: URL) => {
      if (url.pathname === '/keys/current') return Response.json({ userID: 123, access: { user: { library: true } } });
      const payload = url.pathname.endsWith('/collections')
        ? [{ key: 'COLL1234', data: { name: 'Research', parentCollection: false } }]
        : [{ key: 'ABCD1234', data: { title: 'Synced research', itemType: 'journalArticle', collections: ['COLL1234'] } }];
      return Response.json(payload, { headers: { 'Total-Results': '1', 'Last-Modified-Version': '3' } });
    });
    vi.stubGlobal('fetch', fetch);
    const connection = await call('/zotero/connection', 'PUT', { key });
    expect(connection).toMatchObject({ configured: true, userId: '123', papers: [] });
    expect(JSON.stringify(connection)).not.toContain(key);
    const synced = await call('/zotero/sync', 'POST');
    expect(synced.papers[0].data.title).toBe('Synced research');
    expect(synced.collections[0].data.name).toBe('Research');
    expect(JSON.stringify(synced)).not.toContain(key);
    expect(fetch).toHaveBeenCalledWith(
      new URL('https://api.zotero.org/keys/current'),
      expect.objectContaining({ headers: expect.objectContaining({ 'Zotero-API-Key': key }) }),
    );
    expect(await call('/articles/catalog', 'GET', undefined, { zoteroCollection: 'COLL1234' })).toHaveLength(1);
  });

  it('keeps the existing account if the new key lacks library permission', async () => {
    await prisma.zoteroConnection.create({ data: { id: 1, userId: '123', key: 'working-key' } });
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ userID: 456, access: { user: { library: false } } })));
    await expect(call('/zotero/connection', 'PUT', { key: 'different-key' })).rejects.toMatchObject({ status: 403 });
    expect(await prisma.zoteroConnection.findUnique({ where: { id: 1 } })).toMatchObject({ userId: '123', key: 'working-key' });
  });

  it('creates a persistent Zotero article with the common edit and section APIs', async () => {
    await prisma.zoteroConnection.create({data:{id:1,userId:'123',key:'test-only'}});
    await prisma.zoteroLibrary.create({data:{userId:'123',syncedAt:new Date(),papers:JSON.stringify([
      {key:'ABCD1234',data:{title:'Zotero paper',itemType:'journalArticle',abstractNote:'An available source abstract.',creators:[{creatorType:'author',firstName:'Alice',lastName:'Smith'}],tags:[{tag:'networks'}]}},
    ])}});
    const {id} = await call('/zotero/items/ABCD1234/open','POST');
    expect((await call('/zotero/items/ABCD1234/open','POST')).id).toBe(id);
    await call(`/articles/${id}/enrich`,'POST');
    let paper = await call(`/articles/${id}`);
    expect(paper.source).toBe('ZOTERO');
    expect(paper.abstract).toBe('An available source abstract.');
    expect(paper.summary).toBeNull();
    expect(paper.authors[0].author.name).toBe('Alice Smith');
    expect(paper.keywords[0].keyword.name).toBe('networks');
    await call(`/articles/${id}/sections`,'PATCH',{abstract:'My edited abstract',scope:'My scope'});
    await call(`/articles/${id}/enrich`,'POST');
    paper = await call(`/articles/${id}`);
    expect(paper.abstract).toBe('My edited abstract');
    expect(paper.scope).toBe('My scope');
    expect(await call('/articles')).toHaveLength(0);
  });
  it('fills only empty sections from a cached PDF and respects an intentionally cleared section', async () => {
    const article = await createArticle(articleInput.parse({title:'Local paper',summary:'My summary'}),{name:'paper.pdf',content:Buffer.from('%PDF-test')});
    await prisma.articlePdf.update({where:{articleId:article.id},data:{analysis:JSON.stringify({abstract:'Extracted abstract.',summary:'Extracted summary.',scope:'Extracted scope.'})}});
    await call(`/articles/${article.id}/enrich`,'POST');
    let paper = await call(`/articles/${article.id}`);
    expect(paper.abstract).toBe('Extracted abstract.');
    expect(paper.summary).toBe('My summary');
    await call(`/articles/${article.id}/sections`,'PATCH',{abstract:''});
    await call(`/articles/${article.id}/enrich`,'POST');
    paper = await call(`/articles/${article.id}`);
    expect(paper.abstract).toBe('');
    expect(paper.scope).toBe('Extracted scope.');
  });
  it('keeps edits on sync while refreshing unchanged source metadata and permits the same DOI in both libraries', async () => {
    const input = articleInput.parse({title:'Original',doi:'10.1234/shared',abstract:'Original abstract',authors:[{name:'Alice Smith'}]});
    const local = await createArticle(input);
    const zotero = await createArticle(input,undefined,{source:'ZOTERO',zoteroUserId:'123',zoteroKey:'ABCD1234',zoteroBaseline:JSON.stringify(input)});
    await updateArticle(zotero.id,{...input,title:'Locally edited'});
    await refreshZoteroArticle(zotero.id,{...input,title:'New remote title',abstract:'New remote abstract'});
    expect((await prisma.article.findUniqueOrThrow({where:{id:zotero.id}})).title).toBe('Locally edited');
    expect((await prisma.article.findUniqueOrThrow({where:{id:zotero.id}})).abstract).toBe('New remote abstract');
    expect((await prisma.article.findUniqueOrThrow({where:{id:local.id}})).title).toBe('Original');
  });
});


describe('library mind map', () => {
  it('keeps project placements in local and synced collections through folder deletion and backup restore', async () => {
    const field = await prisma.researchField.create({ data: { id: 'local-list', name: 'Local list' } });
    await prisma.zoteroConnection.create({ data: { id: 1, userId: '123', key: 'test-only' } });
    await prisma.zoteroLibrary.create({ data: {
      userId: '123', syncedAt: new Date(), papers: '[]',
      collections: JSON.stringify([{ key: 'CHILD001', data: { name: 'Methods', parentCollection: 'PARENT01' } }]),
    } });
    const local = { source: 'LOCAL', id: field.id };
    const zotero = { source: 'ZOTERO', id: 'CHILD001' };
    const map = await call('/library-mind-map', 'POST', { title: 'Review', collections: [local] });
    expect(map.collections).toEqual([local]);
    const route = `/library-mind-map/${map.id}/collections`;
    const add = { add: [zotero], remove: [] };
    await call(route, 'PATCH', add);
    await call(route, 'PATCH', add);
    await expect(call(route, 'PATCH', { add: [{ source: 'ZOTERO', id: 'MISSING1' }], remove: [local] }))
      .rejects.toMatchObject({ status: 409 });
    expect((await call('/library-mind-map'))[0].collections).toEqual([local, zotero]);

    await prisma.zoteroConnection.update({ where: { id: 1 }, data: { userId: '456' } });
    expect((await call('/library-mind-map'))[0].collections).toEqual([local]);
    await call(route, 'PATCH', { add: [], remove: [zotero] });
    await prisma.zoteroConnection.update({ where: { id: 1 }, data: { userId: '123' } });
    const backup = await call('/backup');
    await prisma.researchField.delete({ where: { id: field.id } });
    expect((await call('/library-mind-map'))[0].collections).toEqual([zotero]);
    await call('/backup/restore', 'POST', backup);
    expect((await call('/library-mind-map'))[0].collections).toEqual([local, zotero]);
  });

  it('lists both paper sources and preserves references, notes and labeled connections independently of article maps', async () => {
    const local = await createArticle(articleInput.parse({ title: 'Local study' }));
    await prisma.zoteroConnection.create({ data:{ id:1, userId:'123', key:'test-only' } });
    await prisma.zoteroLibrary.create({ data:{ userId:'123', syncedAt:new Date(), papers:JSON.stringify([
      { key:'ABCD1234', data:{ title:'Zotero study' } },
    ]) } });
    const firstMap = await call('/library-mind-map','POST',{title:'Connections'});
    const secondMap = await call('/library-mind-map','POST',{title:'Methods'});
    const firstPath = `/library-mind-map/${firstMap.id}`;
    const secondPath = `/library-mind-map/${secondMap.id}`;
    const first = await call(firstPath);
    expect(first.papers).toHaveLength(2);
    const graph = {
      nodes: [
        { id:'one', title:'Local study', positionX:0, positionY:0, paper:{ source:'LOCAL', id:local.id } },
        { id:'two', title:'Zotero study', positionX:200, positionY:100, paper:{ source:'ZOTERO', id:'ABCD1234', userId:'123' } },
        { id:'note', title:'Theme', content:'<p>Compare the two studies.</p>', positionX:0, positionY:100 },
      ],
      edges:[{ id:'edge-one', sourceNodeId:'one', targetNodeId:'two', label:'Extends' }],
    };
    await call(firstPath,'PUT',graph);
    const saved = await call(firstPath);
    expect(saved.graph.nodes[1].paper).toEqual(graph.nodes[1]!.paper);
    expect(saved.graph.nodes[2].content).toBe(graph.nodes[2]!.content);
    expect(saved.graph.edges[0].label).toBe('Extends');
    expect(await prisma.mindMapNode.count()).toBe(0);
    await expect(call(firstPath,'PUT',{ ...graph,edges:[{...graph.edges[0],targetNodeId:'missing'}] })).rejects.toThrow();
    expect((await call(firstPath)).graph).toEqual(saved.graph);
    expect((await call(secondPath)).graph.nodes).toEqual([]);
    await call(secondPath,'PATCH',{title:'Methods compared'});
    expect((await call('/library-mind-map')).map((map: {title:string})=>map.title)).toEqual(['Methods compared','Connections']);
  });
});

it('mixes local and Zotero papers in one sorted and filtered catalog without duplicating linked records', async () => {
  await createArticle(articleInput.parse({ title:'A local study', authors:[{name:'Ada Lee'}] }));
  await createArticle(articleInput.parse({ title:'B edited Zotero study', readingStatus:'READ', authors:[{name:'Ada Lee'}] }),
    undefined, { source:'ZOTERO', zoteroUserId:'123', zoteroKey:'ABCD1234' });
  await prisma.zoteroConnection.create({ data:{ id:1,userId:'123',key:'test-only' } });
  await prisma.zoteroLibrary.create({ data:{ userId:'123',syncedAt:new Date(),papers:JSON.stringify([
    {key:'ABCD1234',data:{title:'Remote original'}},
    {key:'EBFG2345',data:{title:'C unopened Zotero study',creators:[{firstName:'Ada',lastName:'Lee'}],tags:[{tag:'networks'}]}},
  ]) } });
  const result = await call('/articles/catalog','GET',undefined,{ sort:'title',direction:'asc',author:'ada' });
  expect(result.map((paper: {title:string})=>paper.title)).toEqual(['A local study','B edited Zotero study','C unopened Zotero study']);
  expect(result[2].id).toBe('zotero:EBFG2345');
  expect(await call('/articles/catalog','GET',undefined,{status:'READ'})).toHaveLength(1);
  expect(await call('/articles/catalog','GET',undefined,{keyword:'NETWORKS'})).toHaveLength(1);
  const found = await call('/articles/catalog','GET',undefined,{q:'unopened ada networks'});
  expect(found.map((paper: { id: string }) => paper.id)).toEqual(['zotero:EBFG2345']);
  expect(found[0].authors).toEqual(['Ada Lee']);
});

it('filters direct Zotero memberships for opened and unopened papers and preserves local memberships', async () => {
  const localFolder = await prisma.researchField.create({ data: { name: 'Reading list' } });
  const otherFolder = await prisma.researchField.create({ data: { name: 'Methods', parentId: localFolder.id } });
  const local = await createArticle(articleInput.parse({ title: 'Local study', fieldIds: [otherFolder.id] }));
  const linked = await createArticle(articleInput.parse({ title: 'Edited Zotero title', fieldIds: [otherFolder.id] }),
    undefined, { source: 'ZOTERO', zoteroUserId: '123', zoteroKey: 'PAPER001' });
  await prisma.zoteroConnection.create({ data: { id: 1, userId: '123', key: 'test-only' } });
  const collections = [
    { key: 'PARENT01', data: { name: 'Research' } },
    { key: 'CHILD001', data: { name: 'Methods', parentCollection: 'PARENT01' } },
  ];
  await prisma.zoteroLibrary.create({ data: {
    userId: '123', syncedAt: new Date(), collections: JSON.stringify(collections),
    papers: JSON.stringify([
      { key: 'PAPER001', data: { title: 'Original title', collections: ['PARENT01', 'CHILD001'] } },
      { key: 'PAPER002', data: { title: 'Unopened study', collections: ['CHILD001'] } },
      { key: 'PAPER003', data: { title: 'Older snapshot without memberships' } },
    ]),
  } });

  const listing = await call('/zotero', 'GET', undefined, { view: 'collections' });
  expect(listing.collections).toEqual(collections);
  expect(listing.papers).toEqual([]);
  const catalog = (query: Record<string, string>) => call('/articles/catalog', 'GET', undefined, { ...query, sort: 'title', direction: 'asc' });
  expect((await catalog({ zoteroCollection: 'PARENT01' })).map((row: { id: string }) => row.id)).toEqual([linked.id]);
  const childPapers = await catalog({ zoteroCollection: 'CHILD001' });
  expect(childPapers.map((row: { title: string }) => row.title)).toEqual(['Edited Zotero title', 'Unopened study']);
  expect(childPapers[1].id).toBe('zotero:PAPER002');
  expect(await catalog({ fieldId: localFolder.id })).toHaveLength(0);

  const path = `/articles/${linked.id}/collections`;
  await expect(call(path, 'PATCH', { add: ['missing'], remove: [otherFolder.id] })).rejects.toMatchObject({ status: 409 });
  const change = { add: [localFolder.id], remove: [] };
  await call(path, 'PATCH', change);
  await call(path, 'PATCH', change);
  expect((await catalog({ fieldId: localFolder.id })).map((row: { id: string }) => row.id)).toEqual([linked.id]);
  expect((await catalog({ fieldId: otherFolder.id })).map((row: { id: string }) => row.id)).toEqual([linked.id, local.id]);
  await call(path, 'PATCH', { add: [], remove: [localFolder.id] });
  expect(await catalog({ fieldId: localFolder.id })).toHaveLength(0);
  expect(await catalog({ zoteroCollection: 'CHILD001' })).toHaveLength(2);
});
