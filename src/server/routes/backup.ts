import { libraryMapInput, namedLibraryMap } from '../../shared/libraryMindMap.js';
import { sanitizeRichText } from '../richText.js';
import { Router } from 'express';
import { z } from 'zod';
import { asyncRoute } from '../async.js';
import { prisma } from '../db.js';
import { AppError } from '../errors.js';

export const backupRouter = Router();
const records=z.array(z.record(z.unknown()));
export const backupSchema=z.object({version:z.union([z.literal(1),z.literal(2)]),exportedAt:z.string().datetime(),data:z.object({fields:records,articles:records,authors:records,articleAuthors:records,keywords:records,articleKeywords:records,articleFields:records,nodes:records,edges:records,comments:records,customFields:records.default([]),libraryMindMap:libraryMapInput.optional(),libraryMindMaps:z.array(namedLibraryMap).optional()})});

backupRouter.get('/',asyncRoute(async(_req,res)=>{
 const [fields,articles,authors,articleAuthors,keywords,articleKeywords,articleFields,nodes,edges,comments,customFields,mindMaps]=await prisma.$transaction([prisma.researchField.findMany(),prisma.article.findMany(),prisma.author.findMany(),prisma.articleAuthor.findMany(),prisma.keyword.findMany(),prisma.articleKeyword.findMany(),prisma.articleField.findMany(),prisma.mindMapNode.findMany(),prisma.mindMapEdge.findMany(),prisma.comment.findMany(),prisma.articleCustomField.findMany(),prisma.libraryMindMap.findMany({
  orderBy: { id: 'asc' }, include: { fields: { select: { fieldId: true } }, zoteroCollections: { select: { userId: true, key: true } } },
 })]);
 res.setHeader('Content-Disposition',`attachment; filename="paper-organizer-backup-${new Date().toISOString().slice(0,10)}.json"`);
 res.json({version:2,exportedAt:new Date().toISOString(),data:{fields,articles,authors,articleAuthors,keywords,articleKeywords,articleFields,nodes,edges,comments,customFields,libraryMindMaps:mindMaps.map(map=>({...map,graph:JSON.parse(map.graph)}))}});
}));

backupRouter.post('/validate',(req,res)=>{const result=backupSchema.safeParse(req.body);if(!result.success)throw new AppError(400,'This is not a valid Paper Organizer backup.','INVALID_BACKUP',result.error.flatten());const data=result.data.data;res.json({success:true,data:{fields:data.fields.length,papers:data.articles.length,authors:data.authors.length,keywords:data.keywords.length,comments:data.comments.length,nodes:data.nodes.length,customFields:data.customFields.length}})});

backupRouter.post('/restore',asyncRoute(async(req,res)=>{
 const parsed=backupSchema.safeParse(req.body);if(!parsed.success)throw new AppError(400,'This is not a valid Paper Organizer backup.','INVALID_BACKUP');const data=parsed.data.data;
 await prisma.$transaction(async tx=>{
  await tx.comment.deleteMany();await tx.mindMapEdge.deleteMany();await tx.mindMapNode.deleteMany();await tx.articleCustomField.deleteMany();await tx.articleKeyword.deleteMany();await tx.articleAuthor.deleteMany();await tx.articleField.deleteMany();await tx.article.deleteMany();await tx.keyword.deleteMany();await tx.author.deleteMany();await tx.researchField.deleteMany();
  const revive=(value:unknown)=>typeof value==='string'&&/^\d{4}-\d\d-\d\dT/.test(value)?new Date(value):value;
  const rows=(list:Record<string,unknown>[])=>list.map(row=>Object.fromEntries(Object.entries(row).map(([key,value])=>[key,revive(value)])));
  for(const row of rows(data.fields))await tx.researchField.create({data:row as never});
  if (data.libraryMindMaps) {
   await tx.libraryMindMap.deleteMany();
   for (const { id, title, graph, fields, zoteroCollections } of data.libraryMindMaps) {
    const nodes = graph.nodes.map(node => ({ ...node, content: sanitizeRichText(node.content) }));
    await tx.libraryMindMap.create({ data: {
     id, title, graph: JSON.stringify({ nodes, edges: graph.edges }),
     fields: { create: fields }, zoteroCollections: { create: zoteroCollections },
    } });
   }
  } else if (data.libraryMindMap) {
   const nodes = data.libraryMindMap.nodes.map(node => ({ ...node, content: sanitizeRichText(node.content) }));
   const graph = JSON.stringify({ nodes, edges: data.libraryMindMap.edges });
   const title = 'Research Mind Map';
   await tx.libraryMindMap.upsert({ where: { id: 1 }, create: { id: 1, title, graph }, update: { title, graph } });
  }
  for(const source of rows(data.articles)){const row={...source};if(!row.recordType&&row.venue)row.recordType=row.venue;await tx.article.create({data:row as never})}
  for(const row of rows(data.authors))await tx.author.create({data:row as never});for(const row of rows(data.keywords))await tx.keyword.create({data:row as never});for(const row of rows(data.articleFields))await tx.articleField.create({data:row as never});for(const row of rows(data.articleAuthors))await tx.articleAuthor.create({data:row as never});for(const row of rows(data.articleKeywords))await tx.articleKeyword.create({data:row as never});for(const row of rows(data.customFields))await tx.articleCustomField.create({data:row as never});for(const row of rows(data.nodes))await tx.mindMapNode.create({data:row as never});for(const row of rows(data.edges))await tx.mindMapEdge.create({data:row as never});for(const row of rows(data.comments))await tx.comment.create({data:row as never});
 });
 res.json({success:true,data:{message:'Backup restored successfully.'}});
}));
