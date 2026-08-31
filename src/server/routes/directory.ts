import { Router } from 'express';
import { z } from 'zod';
import { asyncRoute } from '../async.js';
import { prisma } from '../db.js';

export const directoryRouter = Router();
directoryRouter.get('/authors', asyncRoute(async (req, res) => { const q = z.string().max(200).catch('').parse(req.query.q); res.json({ success: true, data: await prisma.author.findMany({ where: { name: { contains: q } }, orderBy: { name: 'asc' }, take: 30 }) }); }));
directoryRouter.get('/keywords', asyncRoute(async (req, res) => { const q = z.string().max(100).catch('').parse(req.query.q); res.json({ success: true, data: await prisma.keyword.findMany({ where: { name: { contains: q } }, orderBy: { name: 'asc' }, take: 30 }) }); }));
directoryRouter.get('/search', asyncRoute(async (req, res) => {
  const q = z.string().trim().min(1).max(200).parse(req.query.q);
  const [fields, articles, authors, keywords, comments] = await Promise.all([
    prisma.researchField.findMany({ where: { OR: [{ name: { contains: q } }, { description: { contains: q } }] }, take: 12 }),
    prisma.article.findMany({ where: { OR: [{ title: { contains: q } }, { recordType: { contains: q } }, { publicationDateText: { contains: q } }, { abstract: { contains: q } }, { scope: { contains: q } }, { keyClaims: { contains: q } }, { limitations: { contains: q } }, { futureWork: { contains: q } }, { interestingToMe: { contains: q } }, { customFields: { some: { OR: [{ name: { contains: q } }, { content: { contains: q } }] } } }] }, include:{authors:{orderBy:{displayOrder:'asc'},include:{author:true}}}, take: 20 }),
    prisma.author.findMany({ where: { name: { contains: q } }, take: 8, include: { articles: { select: { articleId: true }, take: 4 } } }),
    prisma.keyword.findMany({ where: { name: { contains: q } }, take: 8, include: { articles: { select: { articleId: true }, take: 4 } } }),
    prisma.comment.findMany({ where: { body: { contains: q } }, take: 12, include: { article: { select: { title: true } } } }),
  ]);
  const publicArticles = articles.map(({ shortTitle, venue, personalSummary, ...article }) => {
    void shortTitle;
    void venue;
    void personalSummary;
    return article;
  });
  res.json({ success: true, data: { fields, articles: publicArticles, authors, keywords, comments } });
}));
