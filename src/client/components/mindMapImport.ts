import { mapInput, type MapInput } from '../../shared/schemas';

export const MIND_MAP_IMPORT_EXAMPLE={
 version:1,
 nodes:[
  {id:'main-topic',nodeType:'MAIN_TOPIC',title:'Main topic',content:'Optional details about the central topic',positionX:350,positionY:60,styleVariant:'ROOT'},
  {id:'key-idea',nodeType:'KEY_IDEA',title:'Key idea',content:'A supporting explanation',positionX:350,positionY:240,styleVariant:'STANDARD'},
 ],
 edges:[
  {id:'edge-1',sourceNodeId:'main-topic',targetNodeId:'key-idea',edgeType:'SMOOTHSTEP'},
 ],
} as const;

const isRecord=(value:unknown):value is Record<string,unknown>=>typeof value==='object'&&value!==null&&!Array.isArray(value);
const stringValue=(...values:unknown[])=>values.find((value):value is string=>typeof value==='string'&&value.trim().length>0);
const numberValue=(...values:unknown[])=>values.find((value):value is number=>typeof value==='number'&&Number.isFinite(value));

export function normalizeMindMapJson(value:unknown):MapInput{
 if(!isRecord(value)||!Array.isArray(value.nodes)||!Array.isArray(value.edges))throw new Error('The JSON file must contain nodes and edges arrays.');
 const nodes=value.nodes.map((raw,index)=>{
  if(!isRecord(raw))throw new Error(`Node ${index+1} is not a valid object.`);
  const data=isRecord(raw.data)?raw.data:{};
  const position=isRecord(raw.position)?raw.position:{};
  const id=stringValue(raw.id);
  const title=stringValue(raw.title,data.title,data.label);
  if(!id||!title)throw new Error(`Node ${index+1} must have an ID and title.`);
  const nodeType=stringValue(raw.nodeType,data.nodeType)??'KEY_IDEA';
  return {id,nodeType,title,content:stringValue(raw.content,data.content)??null,positionX:numberValue(raw.positionX,position.x)??(index%3)*260,positionY:numberValue(raw.positionY,position.y)??Math.floor(index/3)*170,styleVariant:stringValue(raw.styleVariant,data.styleVariant)??(nodeType==='MAIN_TOPIC'?'ROOT':'STANDARD'),width:numberValue(raw.width)??null,height:numberValue(raw.height)??null};
 });
 const edges=value.edges.map((raw,index)=>{
  if(!isRecord(raw))throw new Error(`Connection ${index+1} is not a valid object.`);
  const sourceNodeId=stringValue(raw.sourceNodeId,raw.source),targetNodeId=stringValue(raw.targetNodeId,raw.target);
  if(!sourceNodeId||!targetNodeId)throw new Error(`Connection ${index+1} must reference a source and target node.`);
  const edgeType=stringValue(raw.edgeType,raw.type)?.toUpperCase();
  return {id:stringValue(raw.id)??`edge-${index+1}`,sourceNodeId,targetNodeId,edgeType:edgeType==='STRAIGHT'?'STRAIGHT' as const:edgeType==='BEZIER'?'BEZIER' as const:'SMOOTHSTEP' as const};
 });
 const parsed=mapInput.safeParse({nodes,edges});
 if(!parsed.success)throw new Error(parsed.error.issues[0]?.message??'The mind-map JSON contains invalid data.');
 const ids=new Set(parsed.data.nodes.map(node=>node.id));
 if(ids.size!==parsed.data.nodes.length)throw new Error('Every node must have a unique ID.');
 if(parsed.data.edges.some(edge=>!ids.has(edge.sourceNodeId)||!ids.has(edge.targetNodeId)))throw new Error('Every connection must reference nodes included in the file.');
 return parsed.data;
}
