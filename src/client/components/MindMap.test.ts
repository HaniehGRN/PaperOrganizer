import { describe, expect, it } from 'vitest';
import { MIND_MAP_IMPORT_EXAMPLE, normalizeMindMapJson } from './mindMapImport';

describe('mind-map JSON import',()=>{
 it('ships a downloadable example that is valid for import',()=>{
  const map=normalizeMindMapJson(MIND_MAP_IMPORT_EXAMPLE);
  expect(map).toMatchObject({nodes:[{id:'main-topic'},{id:'key-idea'}],edges:[{sourceNodeId:'main-topic',targetNodeId:'key-idea'}]});
 });

 it('accepts an Paper Organizer mind map',()=>{
  const map=normalizeMindMapJson({nodes:[{id:'root',nodeType:'MAIN_TOPIC',title:'Imported topic',content:'Ready content',positionX:10,positionY:20,styleVariant:'ROOT'}],edges:[]});
  expect(map.nodes[0]).toMatchObject({id:'root',title:'Imported topic',content:'Ready content',positionX:10,positionY:20});
 });

 it('normalizes React Flow JSON and preserves its graphical positions',()=>{
  const map=normalizeMindMapJson({nodes:[{id:'one',position:{x:125,y:80},data:{label:'First idea',content:'Details'}},{id:'two',position:{x:400,y:80},data:{title:'Second idea',nodeType:'FINDING'}}],edges:[{id:'connection',source:'one',target:'two',type:'smoothstep'}]});
  expect(map.nodes.map(node=>[node.title,node.positionX,node.positionY])).toEqual([['First idea',125,80],['Second idea',400,80]]);
  expect(map.edges[0]).toMatchObject({sourceNodeId:'one',targetNodeId:'two'});
 });

 it('rejects connections to missing nodes before changing the canvas',()=>{
  expect(()=>normalizeMindMapJson({nodes:[{id:'one',title:'Only node',positionX:0,positionY:0}],edges:[{source:'one',target:'missing'}]})).toThrow('Every connection must reference nodes included in the file.');
 });

 it('preserves supported semantic colors and rejects unknown color tokens',()=>{
  expect(normalizeMindMapJson({nodes:[{id:'one',positionX:0,positionY:0,colorToken:'muted-blue'}],edges:[]}).nodes[0]?.colorToken).toBe('muted-blue');
  expect(()=>normalizeMindMapJson({nodes:[{id:'one',positionX:0,positionY:0,colorToken:'neon-purple'}],edges:[]})).toThrow();
 });

 it('accepts title-only, content-only, type-only, and completely empty nodes without persisting placeholders',()=>{
  const map=normalizeMindMapJson({nodes:[
   {id:'title',title:'Title only',positionX:0,positionY:0},
   {id:'content',content:'Content only',positionX:0,positionY:100},
   {id:'type',nodeType:'Custom insight',positionX:0,positionY:200},
   {id:'empty',title:'  ',nodeType:null,content:'',positionX:0,positionY:300},
  ],edges:[]});
  expect(map.nodes[1]).toMatchObject({title:null,nodeType:null,content:'Content only'});
  expect(map.nodes[2]?.nodeType).toBe('Custom insight');
  expect(map.nodes[3]).toMatchObject({title:null,nodeType:null,content:null});
  expect(JSON.stringify(map)).not.toMatch(/Untitled|No type|No content/);
 });
});
