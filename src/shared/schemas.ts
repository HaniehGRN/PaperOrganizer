import { z } from 'zod';

export const idSchema = z.string().min(1).max(100);
export const fieldInput = z.object({
  name: z.string().trim().min(1, 'Field name is required.').max(120),
  description: z.string().trim().max(2000).nullable().optional(),
  parentId: idSchema.nullable().optional(),
  displayOrder: z.number().int().min(0).optional(),
});
export const readingStatuses = ['UNREAD', 'READING', 'READ'] as const;
export const recordTypes = ['Journal Article','Conference Paper','Review Article','Book Chapter','Thesis','Report','Preprint','Dataset','Other'] as const;
export const customFieldInput = z.object({
  id: idSchema.optional(),
  name: z.string().trim().min(1, 'Custom field name is required.').max(120),
  content: z.string().trim().max(50000).nullable().optional(),
  displayOrder: z.number().int().min(0),
});
export const articleInput = z.object({
  title: z.string().trim().min(1, 'Title is required.').max(500),
  publicationDate: z.string().datetime().nullable().optional(),
  publicationYear: z.number().int().min(1000).max(9999).nullable().optional(),
  publicationDateText: z.string().trim().max(100).nullable().optional(),
  recordType: z.string().trim().max(300).nullable().optional(),
  doi: z.string().trim().max(200).nullable().optional(),
  externalUrl: z.string().url('Enter a valid URL.').nullable().or(z.literal('')).optional(),
  localPdfPath: z.string().trim().max(500).nullable().optional(),
  abstract: z.string().trim().max(50000).nullable().optional(),
  summary: z.string().trim().max(50000).nullable().optional(),
  readingStatus: z.enum(readingStatuses).default('UNREAD'),
  priority: z.number().int().min(0).max(5).default(0),
  generalNotes: z.string().trim().max(50000).nullable().optional(),
  scope: z.string().trim().max(50000).nullable().optional(),
  keyClaims: z.string().trim().max(50000).nullable().optional(),
  limitations: z.string().trim().max(50000).nullable().optional(),
  futureWork: z.string().trim().max(50000).nullable().optional(),
  interestingToMe: z.string().trim().max(50000).nullable().optional(),
  fieldIds: z.array(idSchema).default([]),
  authors: z.array(z.object({ id: idSchema.optional(), name: z.string().trim().min(1).max(200) })).default([]),
  keywords: z.array(z.object({ id: idSchema.optional(), name: z.string().trim().min(1).max(100) })).default([]),
  customFields: z.array(customFieldInput).max(100).default([]),
}).superRefine((value,context)=>{const names=new Set<string>();for(const [index,field] of value.customFields.entries()){const normalized=field.name.trim().toLocaleLowerCase();if(names.has(normalized))context.addIssue({code:z.ZodIssueCode.custom,path:['customFields',index,'name'],message:'Custom field names must be unique within a paper.'});names.add(normalized)}});
export const commentInput = z.object({
  body: z.string().trim().min(1, 'Comment text is required.').max(10000),
  parentId: idSchema.nullable().optional(),
  nodeId: idSchema.nullable().optional(),
});
export const nodeTypes = ['MAIN_TOPIC', 'KEY_IDEA', 'METHOD', 'FINDING', 'CONCLUSION', 'LIMITATION', 'QUESTION'] as const;
export const nodeColorTokens = ['default','white','gray','slate','charcoal','muted-blue','muted-green','muted-amber','muted-rose'] as const;
export const nodeInput = z.object({
  id: idSchema,
  nodeType: z.string().trim().max(120).nullable().optional().transform(value=>value||null),
  title: z.string().trim().max(300).nullable().optional().transform(value=>value||null),
  content: z.string().trim().max(50000).nullable().optional().transform(value=>value||null),
  positionX: z.number().finite(), positionY: z.number().finite(),
  styleVariant: z.enum(['ROOT', 'STANDARD']).default('STANDARD'),
  colorToken: z.enum(nodeColorTokens).default('default'),
  width: z.number().positive().nullable().optional(), height: z.number().positive().nullable().optional(),
});
export const edgeInput = z.object({
  id: idSchema, sourceNodeId: idSchema, targetNodeId: idSchema,
  edgeType: z.enum(['SMOOTHSTEP', 'STRAIGHT', 'BEZIER']).default('SMOOTHSTEP'),
}).refine((v) => v.sourceNodeId !== v.targetNodeId, { message: 'A node cannot connect to itself.' });
export const mapInput = z.object({ nodes: z.array(nodeInput).max(500), edges: z.array(edgeInput).max(1000) });

export type ArticleInput = z.infer<typeof articleInput>;
export type FieldInput = z.infer<typeof fieldInput>;
export type MapInput = z.infer<typeof mapInput>;
