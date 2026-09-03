import { describe, expect, it } from 'vitest';
import { normalizeArticleJson } from './ArticleJsonDialog';
import type { Field } from '../types';

const field=(id:string,name:string):Field=>({id,name,description:null,parentId:null,displayOrder:0,createdAt:'',updatedAt:'',_count:{articles:0,children:0}});
describe('article JSON normalization',()=>{
 it('normalizes aliases, author formats, duplicates, custom record types, and year-only dates',()=>{
  const result=normalizeArticleJson({'Future Work':'Next',authors:['Jane', {name:' jane '},{name:'John'}],keywords:['AI',' ai '],recordType:'Working Paper',date:'2026'},[]);
  expect(result.recognized).toMatchObject({futureWork:'Next',authors:['Jane','John'],keywords:['AI'],recordType:'Working Paper',date:'2026'});
 });
 it('keeps missing keys absent and reports unknown and invalid fields',()=>{
  const result=normalizeArticleJson({title:'Imported',mystery:{value:1},date:'tomorrow'},[]);
  expect(result.recognized).toEqual({title:'Imported'});expect(result.unknown).toHaveProperty('mystery');expect(result.invalid).toHaveProperty('date');
 });
 it('matches an unambiguous category and refuses ambiguous or missing categories',()=>{
  const result=normalizeArticleJson({categories:['field-ai','Machine Learning','Missing']},[field('field-ai','AI'),field('one','Machine Learning'),field('two','Machine Learning')]);
  expect(result.recognized.fieldIds).toEqual(['field-ai']);expect(result.invalid).toHaveProperty('category: Machine Learning');expect(result.invalid).toHaveProperty('category: Missing');
 });
});
