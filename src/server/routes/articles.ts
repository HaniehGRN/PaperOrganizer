import { Router } from 'express';
import { z } from 'zod';
import type { Article, Prisma } from '@prisma/client';
import { articleInput, idSchema } from '../../shared/schemas.js';
import { paperReference } from '../../shared/libraryMindMap.js';
import { asyncRoute } from '../async.js';
import { prisma } from '../db.js';
import { AppError } from '../errors.js';
import { articleInclude, createArticle, updateArticle } from '../services/articles.js';
import { catalogFilters, paperCatalog } from '../services/paperCatalog.js';
import { paperDetails } from '../services/paperDetails.js';
import { zoteroCredentials } from '../services/zotero/account.js';
import { articleAttachmentsRouter, parseAttachment } from './articles/attachments.js';
import { articleCollectionsRouter } from './articles/collections.js';
import { articleCommentsRouter } from './articles/comments.js';
import { articleResearchRouter } from './articles/research.js';

export const articlesRouter = Router();
articlesRouter.use(articleAttachmentsRouter, articleCollectionsRouter, articleCommentsRouter, articleResearchRouter);

function publicArticle<T extends Pick<Article, 'shortTitle' | 'venue' | 'personalSummary'>>(article: T) {
  const { shortTitle, venue, personalSummary, ...data } = article;
  void shortTitle;
  void venue;
  return { ...data, summary: personalSummary ?? null };
}

const articleQuery = z.object({
  fieldId: idSchema.optional(),
  author: z.string().max(200).optional(),
  keyword: z.string().max(100).optional(),
  date: z.string().regex(/^\d{4}(?:-\d{2}(?:-\d{2})?)?$/).optional(),
  year: z.coerce.number().int().optional(),
  status: z.enum(['UNREAD', 'READING', 'READ']).optional(),
  priority: z.coerce.number().int().min(0).max(5).optional(),
  sort: z.enum(['title', 'publicationDate', 'createdAt', 'updatedAt']).default('updatedAt'),
  direction: z.enum(['asc', 'desc']).default('desc'),
});

articlesRouter.get('/', asyncRoute(async (req, res) => {
  const { fieldId, author, keyword, date, year, status, priority, sort, direction } = articleQuery.parse(req.query);
  const requestedYear = date?.length === 4 ? Number(date) : year;
  const where: Prisma.ArticleWhereInput = fieldId ? { fields: { some: { fieldId } } } : { source: 'LOCAL' };
  if (date && date.length > 4) {
    where.publicationDate = { gte: new Date(`${date}T00:00:00.000Z`), lt: new Date(`${date}T23:59:59.999Z`) };
  } else if (requestedYear) {
    where.OR = [
      { publicationDate: { gte: new Date(`${requestedYear}-01-01T00:00:00.000Z`), lt: new Date(`${requestedYear + 1}-01-01T00:00:00.000Z`) } },
      { publicationYear: requestedYear },
    ];
  }
  if (author) where.authors = { some: { author: { name: { contains: author } } } };
  if (keyword) where.keywords = { some: { keyword: { name: { contains: keyword } } } };
  if (status) where.readingStatus = status;
  if (priority !== undefined) where.priority = priority;
  const articles = await prisma.article.findMany({ where, orderBy: { [sort]: direction }, include: articleInclude });
  res.json({ success: true, data: articles.map(publicArticle) });
}));

articlesRouter.post('/', asyncRoute(async (req, res) => {
  const input = articleInput.parse(req.body);
  const pdf = parseAttachment(req.body?.pdf);
  res.status(201).json({ success: true, data: publicArticle(await createArticle(input, pdf)) });
}));

articlesRouter.get('/catalog', asyncRoute(async (req, res) => {
  const filters = catalogFilters.parse(req.query);
  const account = await zoteroCredentials();
  const papers = await paperCatalog(filters, account?.userId);
  res.set('Cache-Control', 'no-store').json({ success: true, data: papers });
}));

articlesRouter.post('/details', asyncRoute(async (req, res) => {
  const references = z.array(paperReference).min(1).max(500).parse(req.body);
  const account = await zoteroCredentials();
  const papers = await paperDetails(references, account?.userId);
  res.set('Cache-Control', 'no-store').json({ success: true, data: papers });
}));

articlesRouter.get('/:id', asyncRoute(async (req, res) => {
  const article = await prisma.article.findUnique({
    where: { id: idSchema.parse(req.params.id) },
    include: {
      ...articleInclude, pdf: { select: { name: true } }, nodes: true, edges: true,
      comments: { orderBy: { createdAt: 'asc' }, include: { node: { select: { id: true, title: true } } } },
    },
  });
  if (!article) throw new AppError(404, 'Paper not found.');
  res.json({ success: true, data: publicArticle(article) });
}));

articlesRouter.put('/:id', asyncRoute(async (req, res) => {
  const id = idSchema.parse(req.params.id);
  const input = articleInput.parse(req.body);
  const pdf = parseAttachment(req.body?.pdf);
  res.json({ success: true, data: publicArticle(await updateArticle(id, input, pdf)) });
}));

articlesRouter.delete('/:id', asyncRoute(async (req, res) => {
  await prisma.article.delete({ where: { id: idSchema.parse(req.params.id) } });
  res.status(204).end();
}));
