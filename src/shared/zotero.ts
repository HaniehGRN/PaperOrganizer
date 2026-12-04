import { z } from 'zod';

export const zoteroItemKey = z.string().regex(/^[A-Z0-9]{8}$/);
export const zoteroPaper = z.object({
  key: zoteroItemKey,
  data: z.object({
    itemType: z.string(),
    title: z.string().optional(),
    date: z.string().optional(),
    dateAdded: z.string().optional(),
    dateModified: z.string().optional(),
    DOI: z.string().optional(),
    abstractNote: z.string().optional(),
    tags: z.array(z.object({ tag: z.string() })).default([]),
    collections: z.array(z.string()).default([]),
    creators: z.array(z.object({
      creatorType: z.string(),
      name: z.string().optional(),
      firstName: z.string().optional(),
      lastName: z.string().optional(),
    })).default([]),
  }),
});
export const zoteroCollection = z.object({
  key: zoteroItemKey,
  data: z.object({ name: z.string(), parentCollection: z.union([z.string(), z.literal(false)]).optional() }),
});

export type ZoteroPaper = z.infer<typeof zoteroPaper>;
export type ZoteroCollection = z.infer<typeof zoteroCollection>;
export type ZoteroLibraryView = {
  configured: boolean;
  oauthAvailable: boolean;
  userId: string | null;
  syncedAt: string | null;
  papers: ZoteroPaper[];
  collections: ZoteroCollection[];
};
