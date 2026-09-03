import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../db.js';
import { resetDatabase } from '../../test/reset.js';
import { nodeInput } from '../../shared/schemas.js';

describe('optional mind-map node fields',()=>{
 beforeEach(resetDatabase);
 it('stores a completely empty node as null values and keeps it editable',async()=>{
  const article=await prisma.article.create({data:{title:'Node test'}});
  const parsed=nodeInput.parse({id:'empty',title:'  ',nodeType:'',content:' ',positionX:10,positionY:20,styleVariant:'STANDARD'});
  const node=await prisma.mindMapNode.create({data:{articleId:article.id,...parsed}});
  expect(node).toMatchObject({id:'empty',title:null,nodeType:null,content:null});
 });
 it('accepts any combination and preserves a custom type',()=>{
  expect(nodeInput.parse({id:'custom',nodeType:'  Literature Gap  ',positionX:0,positionY:0})).toMatchObject({title:null,nodeType:'Literature Gap',content:null});
 });
 it('defaults node colors and rejects unsupported tokens',()=>{
  expect(nodeInput.parse({id:'default-color',positionX:0,positionY:0}).colorToken).toBe('default');
  expect(()=>nodeInput.parse({id:'bad-color',positionX:0,positionY:0,colorToken:'purple'})).toThrow();
 });
});
