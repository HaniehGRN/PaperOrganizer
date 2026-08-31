import { useCallback, useEffect, useRef, useState } from 'react';
import { ReactFlow, Background, Controls, Handle, MiniMap, Position, addEdge, applyEdgeChanges, applyNodeChanges, type Connection, type Edge, type EdgeChange, type Node, type NodeChange, type NodeProps, type NodeTypes, MarkerType } from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import './MindMap.css';
import { Download, Expand, FileJson, LayoutGrid, Plus, Redo2, Save, Trash2, Undo2, Upload, X } from 'lucide-react';
import { api, json } from '../api';
import type { MapEdgeData, MapNodeData } from '../types';
import { MIND_MAP_IMPORT_EXAMPLE, normalizeMindMapJson } from './mindMapImport';

type Data={title:string;content:string;nodeType:string;styleVariant:string};
type ResearchFlowNode=Node<Data,'research'>;
const typeLabel=(type:string)=>type.replaceAll('_',' ').toLowerCase().replace(/^./,character=>character.toUpperCase());
export function ResearchNode({data}:NodeProps<ResearchFlowNode>){
 return <div className="research-node-content"><Handle type="target" position={Position.Top}/><span className="research-node-type">{typeLabel(data.nodeType)}</span><strong className="research-node-title">{data.title||'Untitled node'}</strong>{data.content&&<p className="research-node-description">{data.content}</p>}<Handle type="source" position={Position.Bottom}/></div>
}
const nodeTypes:NodeTypes={research:ResearchNode};
const toNode=(n:MapNodeData):ResearchFlowNode=>({id:n.id,type:'research',position:{x:n.positionX,y:n.positionY},data:{title:n.title,content:n.content??'',nodeType:n.nodeType,styleVariant:n.styleVariant},className:n.styleVariant==='ROOT'?'map-node-root':'map-node-standard'});
const toEdge=(e:MapEdgeData):Edge=>({id:e.id,source:e.sourceNodeId,target:e.targetNodeId,type:'smoothstep',markerEnd:{type:MarkerType.ArrowClosed}});

export function MindMap({articleId,initialNodes,initialEdges,focusNodeId,onSelectNode}:{articleId:string;initialNodes:MapNodeData[];initialEdges:MapEdgeData[];focusNodeId?:string|null;onSelectNode?:(id:string|null)=>void}){
 const [nodes,setNodes]=useState<ResearchFlowNode[]>(()=>initialNodes.map(toNode)),[edges,setEdges]=useState<Edge[]>(()=>initialEdges.map(toEdge)),[selected,setSelected]=useState<string|null>(null),[status,setStatus]=useState<'saved'|'saving'|'failed'>('saved'),[fullscreen,setFullscreen]=useState(false),[showJsonFormat,setShowJsonFormat]=useState(false);
 const history=useRef<{nodes:ResearchFlowNode[];edges:Edge[]}[]>([]),future=useRef<typeof history.current>([]),timer=useRef<ReturnType<typeof setTimeout>>();
 const snapshot=()=>{history.current=[...history.current.slice(-39),{nodes,edges}];future.current=[]};
 const save=useCallback(async(ns:ResearchFlowNode[],es:Edge[])=>{setStatus('saving');try{await api(`/articles/${articleId}/mind-map`,json('PUT',{nodes:ns.map(n=>({id:n.id,nodeType:n.data.nodeType,title:n.data.title,content:n.data.content||null,positionX:n.position.x,positionY:n.position.y,styleVariant:n.data.styleVariant,width:n.measured?.width??null,height:n.measured?.height??null})),edges:es.map(e=>({id:e.id,sourceNodeId:e.source,targetNodeId:e.target,edgeType:'SMOOTHSTEP'}))}));setStatus('saved')}catch{setStatus('failed')}},[articleId]);
 useEffect(()=>{clearTimeout(timer.current);timer.current=setTimeout(()=>save(nodes,edges),700);return()=>clearTimeout(timer.current)},[nodes,edges,save]);
 useEffect(()=>{if(focusNodeId){setSelected(focusNodeId);setNodes(ns=>ns.map(n=>({...n,selected:n.id===focusNodeId}))) }},[focusNodeId]);
 const changeNodes=(changes:NodeChange<ResearchFlowNode>[])=>setNodes(ns=>applyNodeChanges(changes,ns)); const changeEdges=(changes:EdgeChange<Edge>[])=>setEdges(es=>applyEdgeChanges(changes,es));
 const connect=(c:Connection)=>{snapshot();setEdges(es=>addEdge({...c,id:crypto.randomUUID(),type:'smoothstep',markerEnd:{type:MarkerType.ArrowClosed}},es))};
 const add=()=>{snapshot();const id=crypto.randomUUID();setNodes(ns=>[...ns,{id,type:'research',position:{x:80+ns.length*24,y:80+ns.length*18},data:{title:'New idea',content:'',nodeType:'KEY_IDEA',styleVariant:ns.length?'STANDARD':'ROOT'},className:ns.length?'map-node-standard':'map-node-root'}]);setSelected(id)};
 const updateSelected=(patch:Partial<Data>)=>setNodes(ns=>ns.map(n=>n.id===selected?{...n,data:{...n.data,...patch},className:(patch.styleVariant??n.data.styleVariant)==='ROOT'?'map-node-root':'map-node-standard'}:n));
 const remove=()=>{if(!selected)return;snapshot();setNodes(ns=>ns.filter(n=>n.id!==selected));setEdges(es=>es.filter(e=>e.source!==selected&&e.target!==selected));setSelected(null)};
 const undo=()=>{const prev=history.current.pop();if(!prev)return;future.current.push({nodes,edges});setNodes(prev.nodes);setEdges(prev.edges)}; const redo=()=>{const next=future.current.pop();if(!next)return;history.current.push({nodes,edges});setNodes(next.nodes);setEdges(next.edges)};
 const layout=()=>{snapshot();setNodes(ns=>ns.map((n,i)=>({...n,position:{x:(i%3)*260,y:Math.floor(i/3)*170}})))};
 const exportJson=()=>{const blob=new Blob([JSON.stringify({version:1,nodes:nodes.map(n=>({id:n.id,nodeType:n.data.nodeType,title:n.data.title,content:n.data.content,positionX:n.position.x,positionY:n.position.y,styleVariant:n.data.styleVariant})),edges:edges.map(e=>({id:e.id,sourceNodeId:e.source,targetNodeId:e.target,edgeType:'SMOOTHSTEP'}))},null,2)],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='mind-map.json';a.click();URL.revokeObjectURL(a.href)};
 const downloadImportExample=()=>{const blob=new Blob([JSON.stringify(MIND_MAP_IMPORT_EXAMPLE,null,2)],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='mind-map-import-example.json';a.click();URL.revokeObjectURL(a.href)};
 const importJson=async(file:File)=>{try{const imported=normalizeMindMapJson(JSON.parse(await file.text()));if(nodes.length&&!confirm(`Replace the current mind map with “${file.name}”?\n\n${imported.nodes.length} nodes and ${imported.edges.length} connections will be imported. This can be undone during this editing session.`))return;snapshot();setNodes(imported.nodes.map(node=>toNode({...node,content:node.content??null,width:node.width??null,height:node.height??null})));setEdges(imported.edges.map(toEdge));setSelected(null)}catch(error){alert(error instanceof Error?error.message:'The selected file is not a valid mind-map JSON file.')}};
 const active=nodes.find(n=>n.id===selected);
 return <section className={`mindmap ${fullscreen?'fullscreen':''}`}>
  <header className="section-toolbar">
   <div className="mindmap-heading"><h2>Mind map</h2><span className={`save-state ${status}`}>{status==='saving'?'Saving…':status==='failed'?'Save failed':'Saved'}</span><span className="mindmap-options-label">Draw manually or import a ready JSON file</span></div>
   <div className="toolbar-actions">
    <button className="manual-map-button" onClick={add} title="Draw manually by adding a node"><Plus size={16}/> Draw manually</button>
    <label className="file-button import-map-button" title="Import a ready mind-map JSON file"><Upload size={16}/><span>Import JSON</span><input type="file" accept=".json,application/json" aria-label="Import mind map JSON file" onChange={async event=>{const input=event.currentTarget,file=input.files?.[0];if(file)await importJson(file);input.value=''}}/></label>
    <button className="json-format-button" onClick={()=>setShowJsonFormat(true)} title="View the required JSON format"><FileJson size={16}/> JSON format</button>
    <button onClick={undo} title="Undo"><Undo2 size={16}/></button>
    <button onClick={redo} title="Redo"><Redo2 size={16}/></button>
    <button onClick={layout} title="Auto-layout"><LayoutGrid size={16}/></button>
    <button onClick={()=>save(nodes,edges)} title="Retry save"><Save size={16}/></button>
    <button onClick={exportJson} title="Export JSON"><Download size={16}/></button>
    <button onClick={()=>setFullscreen(value=>!value)} title="Full screen"><Expand size={16}/></button>
   </div>
  </header>
  <div className="map-body">
   <div className="flow-wrap"><ReactFlow nodes={nodes} edges={edges} nodeTypes={nodeTypes} onNodesChange={changeNodes} onEdgesChange={changeEdges} onConnect={connect} onNodeDragStart={snapshot} onSelectionChange={({nodes:selectedNodes})=>{const id=selectedNodes[0]?.id??null;setSelected(id);onSelectNode?.(id)}} fitView deleteKeyCode={['Backspace','Delete']}><Background color="#cbd5e1" gap={22}/><Controls/><MiniMap pannable zoomable nodeColor={node=>node.data.styleVariant==='ROOT'?'#334155':'#f8fafc'}/></ReactFlow></div>
   {active&&<aside className="node-editor"><div><strong>Edit node</strong><button className="icon-button" onClick={remove} aria-label="Delete node"><Trash2 size={16}/></button></div><label>Title<input value={active.data.title} onChange={event=>updateSelected({title:event.target.value})}/></label><label>Type<select value={active.data.nodeType} onChange={event=>updateSelected({nodeType:event.target.value})}>{['MAIN_TOPIC','KEY_IDEA','METHOD','FINDING','CONCLUSION','LIMITATION','QUESTION'].map(type=><option key={type} value={type}>{typeLabel(type)}</option>)}</select></label><label>Content<textarea rows={5} value={active.data.content} onChange={event=>updateSelected({content:event.target.value})}/></label><label>Style<select value={active.data.styleVariant} onChange={event=>updateSelected({styleVariant:event.target.value})}><option value="STANDARD">Standard</option><option value="ROOT">Root</option></select></label></aside>}
  </div>
  {showJsonFormat&&<div className="modal-backdrop" role="presentation" onMouseDown={event=>{if(event.target===event.currentTarget)setShowJsonFormat(false)}}><section className="modal modal-wide json-format-modal" role="dialog" aria-modal="true" aria-labelledby="json-format-title">
   <header><div><h2 id="json-format-title">Mind-map JSON format</h2><p>Use this exact structure when preparing a file to import.</p></div><button className="icon-button" onClick={()=>setShowJsonFormat(false)} aria-label="Close JSON format guide"><X size={18}/></button></header>
   <div className="json-format-body">
    <div className="json-format-summary"><p>The root must contain <code>nodes</code> and <code>edges</code> arrays. Node IDs must be unique, and every connection must reference IDs present in the same file.</p><button className="button secondary" onClick={downloadImportExample}><Download size={15}/> Download example JSON</button></div>
    <pre aria-label="Complete JSON example"><code>{JSON.stringify(MIND_MAP_IMPORT_EXAMPLE,null,2)}</code></pre>
    <div className="json-format-rules">
     <div><strong>Node fields</strong><p><code>id</code> and <code>title</code> are required strings. <code>positionX</code> and <code>positionY</code> are numbers. <code>content</code>, <code>width</code>, and <code>height</code> are optional.</p></div>
     <div><strong>Allowed nodeType values</strong><p><code>MAIN_TOPIC</code>, <code>KEY_IDEA</code>, <code>METHOD</code>, <code>FINDING</code>, <code>CONCLUSION</code>, <code>LIMITATION</code>, or <code>QUESTION</code>.</p></div>
     <div><strong>Styles and connections</strong><p><code>styleVariant</code>: <code>ROOT</code> or <code>STANDARD</code>. <code>edgeType</code>: <code>SMOOTHSTEP</code>, <code>STRAIGHT</code>, or <code>BEZIER</code>.</p></div>
     <div><strong>React Flow files</strong><p>Also accepted: nodes with <code>position: {'{ x, y }'}</code> and <code>data: {'{ title, content, nodeType, styleVariant }'}</code>, plus edges with <code>source</code> and <code>target</code>.</p></div>
    </div>
   </div>
  </section></div>}
 </section>
}
