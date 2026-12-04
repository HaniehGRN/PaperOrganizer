import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { ReactFlow, Background, Controls, Handle, MiniMap, Position, addEdge, applyEdgeChanges, applyNodeChanges, getNodesBounds, useUpdateNodeInternals, type Connection, type Edge, type EdgeChange, type Node, type NodeChange, type NodeProps, type NodeTypes, type ReactFlowInstance, MarkerType } from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import './MindMap.css';
import { Download, Expand, FileImage, FileJson, LayoutGrid, Minimize2, Network, Plus, Redo2, Save, Scan, Trash2, Undo2, Upload, X } from 'lucide-react';
import { toPng } from 'html-to-image';
import { Link } from 'react-router-dom';
import { libraryMapInput, paperReferenceKey, type MapPaper, type PaperReference } from '../../shared/libraryMindMap';
import { Modal } from './Modal';
import { PaperNodeDetails, PaperNodeMetadata } from './PaperMapDetails';
import { ActionMenu } from './ActionMenu';
import { api, json } from '../api';
import type { MapEdgeData, MapNodeData } from '../types';
import { MIND_MAP_IMPORT_EXAMPLE, normalizeMindMapJson } from './mindMapImport';
import { RichTextEditor } from './RichTextEditor';
import { sanitizeRichText } from './richText';
import { applyPngEdgeStyles, centeredNodePosition, includeInPng, MIN_MAP_ZOOM, nextFrame, pngDimensions, pngFilename, triggerPngDownload, visibleFlowCenter } from './mindMapGeometry';
import { nodeColorTokens, type NodeColorToken } from './nodeColors';

type Data={title:string;content:string;nodeType:string;styleVariant:string;colorToken:NodeColorToken;paper?:PaperReference};
type ResearchFlowNode=Node<Data,'research'>;
const MapPapersContext = createContext<ReadonlyMap<string, MapPaper>>(new Map());
const typeLabel=(type:string)=>type.replaceAll('_',' ').toLowerCase().replace(/^./,character=>character.toUpperCase());
export function ResearchNode({id,data}:NodeProps<ResearchFlowNode>){
 const updateNodeInternals=useUpdateNodeInternals();
 const papers = useContext(MapPapersContext);
 const paper = data.paper ? papers.get(paperReferenceKey(data.paper)) : undefined;
 useEffect(()=>{requestAnimationFrame(()=>updateNodeInternals(id))},[id,data.title,data.content,data.nodeType,paper,updateNodeInternals]);
 const empty=!data.title&&!data.nodeType&&!data.content;
 return <div className={`research-node-content ${empty?'empty':''}`} aria-label={empty?'Empty mind-map node':`Mind-map node ${data.title||data.nodeType||''}`} tabIndex={0}><Handle type="target" position={Position.Top}/>{data.nodeType&&<span className="research-node-type">{typeLabel(data.nodeType)}</span>}{data.paper&&<span className="research-node-type">{data.paper.source==='ZOTERO'?'Zotero':'Local paper'}</span>}{data.title&&<strong className="research-node-title">{data.title}</strong>}{paper && <PaperNodeMetadata paper={paper} />}{data.content&&<div className="research-node-description" dangerouslySetInnerHTML={{__html:sanitizeRichText(data.content)}}/>}{empty&&<span className="empty-node-hint" aria-hidden="true">Empty node</span>}<Handle type="source" position={Position.Bottom}/></div>
}
const nodeTypes:NodeTypes={research:ResearchNode};
const nodeClass=(style:string,color:NodeColorToken)=>`${style==='ROOT'?'map-node-root':'map-node-standard'} node-color-${color}`;
const toNode=(n:MapNodeData):ResearchFlowNode=>{const color=(n.colorToken||'default') as NodeColorToken;return {id:n.id,type:'research',position:{x:n.positionX,y:n.positionY},data:{title:n.title??'',content:n.content??'',nodeType:n.nodeType??'',styleVariant:n.styleVariant,colorToken:color,paper:n.paper},className:nodeClass(n.styleVariant,color)}};
const toEdge=(e:MapEdgeData):Edge=>({id:e.id,source:e.sourceNodeId,target:e.targetNodeId,type:'smoothstep',label:e.label,markerEnd:{type:MarkerType.ArrowClosed}});

type MindMapProps = {
 articleTitle?: string;
 initialNodes: MapNodeData[];
 initialEdges: MapEdgeData[];
 focusNodeId?: string | null;
 papersSearch?: string;
 onSelectNode?: (id: string | null) => void;
} & ({ articleId: string; libraryPapers?: never; libraryMapId?: never } | { articleId?: never; libraryPapers: MapPaper[]; libraryMapId: number });

export function MindMap({ articleId, articleTitle, initialNodes, initialEdges, focusNodeId, onSelectNode, libraryPapers, libraryMapId, papersSearch }: MindMapProps) {
 const library = libraryPapers !== undefined;
 const endpoint = library ? `/library-mind-map/${libraryMapId}` : `/articles/${articleId}/mind-map`;
 const [paperPicker, setPaperPicker] = useState(false);
 const [paperQuery, setPaperQuery] = useState('');
 const importFile = useRef<HTMLInputElement>(null);
 const [nodes,setNodes]=useState<ResearchFlowNode[]>(()=>initialNodes.map(toNode)),[edges,setEdges]=useState<Edge[]>(()=>initialEdges.map(toEdge)),[selected,setSelected]=useState<string|null>(null),[status,setStatus]=useState<'saved'|'saving'|'failed'>('saved'),[pngStatus,setPngStatus]=useState<'idle'|'preparing'|'downloaded'|'failed'>('idle'),[fullscreen,setFullscreen]=useState(false),[showJsonFormat,setShowJsonFormat]=useState(false);
 const history=useRef<{nodes:ResearchFlowNode[];edges:Edge[]}[]>([]),future=useRef<typeof history.current>([]),timer=useRef<ReturnType<typeof setTimeout>>(),flow=useRef<ReactFlowInstance<ResearchFlowNode,Edge>|null>(null),flowWrap=useRef<HTMLDivElement|null>(null);
 const snapshot=()=>{history.current=[...history.current.slice(-39),{nodes,edges}];future.current=[]};
 const saveQueue = useRef(Promise.resolve());
 const flushLibrarySave = useRef<(() => void) | null>(null);
 const save = useCallback((nextNodes: ResearchFlowNode[], nextEdges: Edge[]) => {
  const payload = {
   nodes: nextNodes.map(node => ({
    id: node.id, nodeType: node.data.nodeType.trim() || null, title: node.data.title.trim() || null,
    content: sanitizeRichText(node.data.content) || null, positionX: node.position.x, positionY: node.position.y,
    styleVariant: node.data.styleVariant, colorToken: node.data.colorToken,
    width: node.measured?.width ?? null, height: node.measured?.height ?? null,
    ...(library && { paper: node.data.paper }),
   })),
   edges: nextEdges.map(edge => ({
    id: edge.id, sourceNodeId: edge.source, targetNodeId: edge.target, edgeType: 'SMOOTHSTEP',
    ...(library && { label: typeof edge.label === 'string' ? edge.label : undefined }),
   })),
  };
  setStatus('saving');
  saveQueue.current = saveQueue.current.then(async () => {
   try {
    await api(endpoint, json('PUT', payload));
    setStatus(flushLibrarySave.current ? 'saving' : 'saved');
   } catch {
    setStatus('failed');
   }
  });
 }, [endpoint, library]);
 const initialMap = useRef({ nodes, edges });
 const changed = useRef(false);
 useEffect(() => {
  if (!changed.current && nodes === initialMap.current.nodes && edges === initialMap.current.edges) return;
  changed.current = true;
  const persist = () => {
   clearTimeout(timer.current);
   flushLibrarySave.current = null;
   save(nodes, edges);
  };
  if (library) {
   setStatus('saving');
   flushLibrarySave.current = persist;
  }
  timer.current = setTimeout(persist, 700);
  return () => clearTimeout(timer.current);
 }, [nodes, edges, save, library]);
 useEffect(() => () => { flushLibrarySave.current?.(); }, []);
 useEffect(()=>{if(focusNodeId){setSelected(focusNodeId);setNodes(ns=>ns.map(n=>({...n,selected:n.id===focusNodeId}))) }},[focusNodeId]);
 const changeNodes=(changes:NodeChange<ResearchFlowNode>[])=>setNodes(ns=>applyNodeChanges(changes,ns)); const changeEdges=(changes:EdgeChange<Edge>[])=>setEdges(es=>applyEdgeChanges(changes,es));
 const connect=(c:Connection)=>{if(c.source===c.target)return;snapshot();setEdges(es=>addEdge({...c,id:crypto.randomUUID(),type:'smoothstep',markerEnd:{type:MarkerType.ArrowClosed}},es))};
 const add=(paper?: MapPaper)=>{if(!flow.current||!flowWrap.current)return;snapshot();const id=crypto.randomUUID(),rect=flowWrap.current.getBoundingClientRect(),center=visibleFlowCenter(rect,point=>flow.current!.screenToFlowPosition(point)),position=centeredNodePosition(center,nodes);setNodes(ns=>[...ns.map(node=>({...node,selected:false})),{id,type:'research',position,data:{title:paper?.title.slice(0,300)??'',content:'',nodeType:library&&!paper?'Note':'',paper:paper?.reference,styleVariant:ns.length?'STANDARD':'ROOT',colorToken:'default'},className:nodeClass(ns.length?'STANDARD':'ROOT','default'),selected:true}]);setSelected(id);onSelectNode?.(id);requestAnimationFrame(()=>requestAnimationFrame(()=>{if(!flow.current||!flowWrap.current)return;const finalRect=flowWrap.current.getBoundingClientRect(),finalCenter=visibleFlowCenter(finalRect,point=>flow.current!.screenToFlowPosition(point));setNodes(current=>current.map(node=>node.id===id?{...node,position:centeredNodePosition(finalCenter,current.filter(other=>other.id!==id))}:node));flowWrap.current.parentElement?.querySelector<HTMLInputElement>('.node-editor input')?.focus()}))};
 const updateSelected=(patch:Partial<Data>)=>setNodes(ns=>ns.map(n=>n.id===selected?{...n,data:{...n.data,...patch},className:nodeClass(patch.styleVariant??n.data.styleVariant,patch.colorToken??n.data.colorToken)}:n));
 const remove=()=>{if(!selected)return;snapshot();setNodes(ns=>ns.filter(n=>n.id!==selected));setEdges(es=>es.filter(e=>e.source!==selected&&e.target!==selected));setSelected(null)};
 const undo=()=>{const prev=history.current.pop();if(!prev)return;future.current.push({nodes,edges});setNodes(prev.nodes);setEdges(prev.edges)}; const redo=()=>{const next=future.current.pop();if(!next)return;history.current.push({nodes,edges});setNodes(next.nodes);setEdges(next.edges)};
 const layout = () => {
  snapshot();
  setNodes(current => {
   let x = 0;
   let y = 0;
   let rowHeight = 0;
   return current.map((node, index) => {
    if (index > 0 && index % 3 === 0) {
     x = 0;
     y += rowHeight + 40;
     rowHeight = 0;
    }
    const position = { x, y };
    x += (node.measured?.width ?? 240) + 32;
    rowHeight = Math.max(rowHeight, node.measured?.height ?? 130);
    return { ...node, position };
   });
  });
 };
 const exportJson = () => {
  const graph = {
   version: 1,
   nodes: nodes.map(node => ({
    id: node.id, nodeType: node.data.nodeType, title: node.data.title, content: node.data.content,
    positionX: node.position.x, positionY: node.position.y, styleVariant: node.data.styleVariant,
    colorToken: node.data.colorToken, ...(library && { paper: node.data.paper }),
   })),
   edges: edges.map(edge => ({
    id: edge.id, sourceNodeId: edge.source, targetNodeId: edge.target, edgeType: 'SMOOTHSTEP',
    ...(library && { label: edge.label }),
   })),
  };
  const url = URL.createObjectURL(new Blob([JSON.stringify(graph, null, 2)], { type: 'application/json' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = library ? 'research-mind-map.json' : 'mind-map.json';
  anchor.click();
  URL.revokeObjectURL(url);
 };
 const exportPng=async()=>{if(pngStatus==='preparing'||!flowWrap.current||!nodes.length)return;const selectedIds=new Set(nodes.filter(node=>node.selected).map(node=>node.id)),activeId=selected;let restoreEdges=()=>{};setPngStatus('preparing');setSelected(null);setNodes(current=>current.map(node=>({...node,selected:false})));try{await document.fonts.ready;await nextFrame();await nextFrame();const viewport=flowWrap.current.querySelector<HTMLElement>('.react-flow__viewport');if(!viewport)throw new Error('Mind-map viewport is unavailable.');restoreEdges=applyPngEdgeStyles(viewport);const bounds=getNodesBounds(nodes),padding=64,{width,height,transform}=pngDimensions(bounds,padding);const dataUrl=await toPng(viewport,{backgroundColor:'#fff',width,height,pixelRatio:2,cacheBust:true,style:{width:`${width}px`,height:`${height}px`,transform},filter:includeInPng});triggerPngDownload(dataUrl,pngFilename(articleTitle??''));setPngStatus('downloaded')}catch(error){console.error('PNG export failed',error);setPngStatus('failed')}finally{restoreEdges();setSelected(activeId);setNodes(current=>current.map(node=>({...node,selected:selectedIds.has(node.id)})))}};
 const downloadImportExample=()=>{const blob=new Blob([JSON.stringify(MIND_MAP_IMPORT_EXAMPLE,null,2)],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='mind-map-import-example.json';a.click();URL.revokeObjectURL(a.href)};
 const importJson=async(file:File)=>{try{const data: unknown = JSON.parse(await file.text()); const imported = library ? libraryMapInput.parse(data) : normalizeMindMapJson(data);if(nodes.length&&!confirm(`Replace the current mind map with “${file.name}”?\n\n${imported.nodes.length} nodes and ${imported.edges.length} connections will be imported. This can be undone during this editing session.`))return;snapshot();setNodes(imported.nodes.map(node=>toNode({...node,content:node.content??null,width:node.width??null,height:node.height??null})));setEdges(imported.edges.map(toEdge));setSelected(null)}catch(error){alert(error instanceof Error?error.message:'The selected file is not a valid mind-map JSON file.')}};
 const active=nodes.find(n=>n.id===selected);
 const selectedEdge = library ? edges.find(edge => edge.selected) : undefined;
 const linkedPaper = active?.data.paper;
 const linkedKey = linkedPaper ? paperReferenceKey(linkedPaper) : undefined;
 const papersByReference = useMemo(() => new Map(libraryPapers?.map(paper => [paperReferenceKey(paper.reference), paper])), [libraryPapers]);
 const linkedAvailable = linkedKey && papersByReference.has(linkedKey);
 const paperLink = linkedPaper?.source === 'ZOTERO' ? `/zotero/items/${linkedPaper.id}` : `/articles/${linkedPaper?.id}`;
 const pinned = new Set(nodes.flatMap(node => node.data.paper ? [paperReferenceKey(node.data.paper)] : []));
 const matches = libraryPapers?.filter(paper => paper.title.toLowerCase().includes(paperQuery.trim().toLowerCase())) ?? [];
 const changeColor=(colorToken:NodeColorToken)=>{if(!active||active.data.colorToken===colorToken)return;snapshot();updateSelected({colorToken})};
 const predefinedTypes=['MAIN_TOPIC','KEY_IDEA','METHOD','FINDING','CONCLUSION','LIMITATION','QUESTION'];
 const typeSuggestions=[...new Map([...predefinedTypes,...nodes.map(node=>node.data.nodeType).filter(Boolean)].map(value=>[value.trim().toLocaleLowerCase(),value.trim()])).values()];
 return <section className={`mindmap ${fullscreen?'fullscreen':''}`}>
  <header className="section-toolbar canvas-toolbar">
   <div className="canvas-insert">
    {library && <button className="button primary" onClick={() => { setPaperQuery(''); setPaperPicker(true); }}><Plus size={16}/> Add paper</button>}
    <button className={library ? 'button secondary' : 'button primary'} onClick={() => add()}><Plus size={16}/> {library ? 'Add note' : 'Add node'}</button>
   </div>
   <div className="canvas-tools">
    <span className={`save-state ${status}`} role="status">{status === 'saving' ? 'Saving…' : status === 'failed' ? 'Save failed' : 'Saved'}</span>
    <button type="button" className="icon-button" disabled={!history.current.length} onClick={undo} title="Undo" aria-label="Undo"><Undo2 size={16}/></button>
    <button type="button" className="icon-button" disabled={!future.current.length} onClick={redo} title="Redo" aria-label="Redo"><Redo2 size={16}/></button>
    <button type="button" className="icon-button" disabled={!nodes.length} onClick={() => flow.current?.fitView({ padding: .2, minZoom: MIN_MAP_ZOOM, duration: 300 })} title="Fit view" aria-label="Fit view"><Scan size={16}/></button>
    <button type="button" className="icon-button" onClick={() => setFullscreen(value => !value)}
     title={fullscreen ? 'Exit full screen' : 'Full screen'} aria-label={fullscreen ? 'Exit full screen' : 'Full screen'}>
     {fullscreen ? <Minimize2 size={16}/> : <Expand size={16}/>}
    </button>
    <ActionMenu label="Mind map tools">
     <button type="button" disabled={!nodes.length} onClick={layout}><LayoutGrid size={16}/> Auto-layout</button>
     <button type="button" onClick={() => {
      const pending = flushLibrarySave.current;
      if (pending) pending();
      else save(nodes, edges);
     }}><Save size={16}/> Save mind map</button>
     <button type="button" onClick={() => importFile.current?.click()}><Upload size={16}/> Import mind map JSON</button>
     {!library && <button type="button" onClick={() => setShowJsonFormat(true)}><FileJson size={16}/> JSON format</button>}
     <button type="button" onClick={exportJson}><Download size={16}/> Export mind map JSON</button>
     <button type="button" disabled={pngStatus === 'preparing' || !nodes.length} onClick={exportPng}><FileImage size={16}/> Download as PNG</button>
    </ActionMenu>
   </div>
   <input ref={importFile} hidden type="file" accept=".json,application/json" aria-label="Import Mind Map from JSON" onChange={async event => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (file) await importJson(file);
    input.value = '';
   }} />
  </header>
  {pngStatus !== 'idle' && <div className={`png-export-status ${pngStatus}`} role="status">{pngStatus === 'preparing' ? 'Preparing PNG…' : pngStatus === 'downloaded' ? 'PNG downloaded' : 'PNG export failed'}</div>}
  <div className="map-body">
   <div className="flow-wrap" ref={flowWrap}><MapPapersContext.Provider value={papersByReference}><ReactFlow nodes={nodes} edges={edges} nodeTypes={nodeTypes} onInit={instance=>{flow.current=instance}} onNodesChange={changeNodes} onEdgesChange={changeEdges} onConnect={connect} onNodeDragStart={snapshot} onSelectionChange={({nodes:selectedNodes})=>{const id=selectedNodes[0]?.id??null;setSelected(id);onSelectNode?.(id)}} minZoom={MIN_MAP_ZOOM} zoomOnScroll={fullscreen} preventScrolling={fullscreen} fitView fitViewOptions={{minZoom:MIN_MAP_ZOOM,padding:.2}} deleteKeyCode={['Backspace','Delete']}><Background color="#cbd5e1" gap={22}/><Controls/><MiniMap pannable zoomable={fullscreen} nodeColor={node=>nodeColorTokens.find(color=>color.token===node.data.colorToken)?.color.startsWith('#')?nodeColorTokens.find(color=>color.token===node.data.colorToken)!.color:node.data.styleVariant==='ROOT'?'#334155':'#f8fafc'}/></ReactFlow></MapPapersContext.Provider>
    {!nodes.length && <div className="canvas-empty"><Network size={26} aria-hidden="true" />
      <p>{library ? 'Add a paper or note to start your map.' : 'Add a node to start your map.'}</p>
    </div>}
   </div>
   {selectedEdge ? <aside className="node-editor">
      <div><strong>Edit connection</strong><button className="icon-button" aria-label="Delete connection" onClick={()=>{
       snapshot();setEdges(current=>current.filter(edge=>edge.id!==selectedEdge.id));
      }}><Trash2 size={16}/></button></div>
      <label>Relationship<input maxLength={120} placeholder="e.g. Extends or disagrees with"
       value={typeof selectedEdge.label==='string'?selectedEdge.label:''}
       onChange={event=>{const label=event.target.value;setEdges(current=>current.map(edge=>edge.id===selectedEdge.id?{...edge,label}:edge))}}/></label>
    </aside> : active&&<aside className="node-editor"><div><strong>Edit node</strong><button className="icon-button" onClick={remove} aria-label="Delete node"><Trash2 size={16}/></button></div>{linkedPaper&&(linkedAvailable
      ? <Link className="button secondary" to={paperLink} state={papersSearch ? { papersSearch } : undefined}>Open paper</Link>
      : <small>This paper is unavailable in the current library.</small>)}
    {linkedPaper && linkedAvailable && <PaperNodeDetails reference={linkedPaper} />}
    <label>Title <span className="optional-label">Optional</span><input maxLength={300} value={active.data.title} onChange={event=>updateSelected({title:event.target.value})}/></label><label>Type <span className="optional-label">Optional</span><input maxLength={120} list="mind-map-node-types" value={active.data.nodeType} placeholder="Choose or enter a custom type" onChange={event=>updateSelected({nodeType:event.target.value})} onBlur={event=>{const trimmed=event.target.value.trim(),existing=typeSuggestions.find(type=>type.toLocaleLowerCase()===trimmed.toLocaleLowerCase());updateSelected({nodeType:existing??trimmed})}}/><datalist id="mind-map-node-types">{typeSuggestions.map(type=><option key={type.toLocaleLowerCase()} value={type}>{typeLabel(type)}</option>)}</datalist></label><label>Content <span className="optional-label">Optional</span><RichTextEditor value={active.data.content} onChange={content=>updateSelected({content})}/></label><label>Style<select value={active.data.styleVariant} onChange={event=>updateSelected({styleVariant:event.target.value})}><option value="STANDARD">Standard</option><option value="ROOT">Root</option></select></label><fieldset className="node-color-picker"><legend>Change Color</legend><div>{nodeColorTokens.map(color=><button key={color.token} type="button" className="node-color-swatch" style={{background:color.color}} aria-label={`Use ${color.label} node color`} aria-pressed={active.data.colorToken===color.token} title={color.label} onClick={()=>changeColor(color.token)}><span className="sr-only">{color.label}</span></button>)}</div><button type="button" className="reset-node-color" onClick={()=>changeColor('default')} disabled={active.data.colorToken==='default'}>Reset Color</button></fieldset></aside>}
  </div>
  {paperPicker&&<Modal title="Add a paper to the map" onClose={()=>setPaperPicker(false)}>
   <div className="modal-body mindmap-paper-picker">
    <label>Search papers<input autoFocus type="search" value={paperQuery} onChange={event=>setPaperQuery(event.target.value)} /></label>
    {!matches.length&&<p>No papers found.</p>}
    <ul>{matches.map(paper=>{
     const key=paperReferenceKey(paper.reference);
     return <li key={key}><button type="button" className="paper-summary-row" disabled={pinned.has(key)} onClick={()=>{
      add(paper);setPaperPicker(false);
     }}><strong>{paper.title}</strong><span className="status">{pinned.has(key)?'On map':paper.reference.source==='ZOTERO'?'Zotero':'Local'}</span></button></li>;
    })}</ul>
   </div>
  </Modal>}
  {showJsonFormat&&<div className="modal-backdrop" role="presentation" onMouseDown={event=>{if(event.target===event.currentTarget)setShowJsonFormat(false)}}><section className="modal modal-wide json-format-modal" role="dialog" aria-modal="true" aria-labelledby="json-format-title">
   <header><div><h2 id="json-format-title">Mind-map JSON format</h2><p>Use this exact structure when preparing a file to import.</p></div><button className="icon-button" onClick={()=>setShowJsonFormat(false)} aria-label="Close JSON format guide"><X size={18}/></button></header>
   <div className="json-format-body">
    <div className="json-format-summary"><p>The root must contain <code>nodes</code> and <code>edges</code> arrays. Node IDs must be unique, and every connection must reference IDs present in the same file.</p><button className="button secondary" onClick={downloadImportExample}><Download size={15}/> Download example JSON</button></div>
    <pre aria-label="Complete JSON example"><code>{JSON.stringify(MIND_MAP_IMPORT_EXAMPLE,null,2)}</code></pre>
    <div className="json-format-rules">
     <div><strong>Node fields</strong><p>Only <code>id</code> and positions are required. <code>title</code>, <code>nodeType</code>, and rich-text <code>content</code> may be strings, empty, or <code>null</code>.</p></div>
     <div><strong>Node types</strong><p>Use a predefined value such as <code>KEY_IDEA</code>, any custom text value, or leave it empty.</p></div>
     <div><strong>Styles and connections</strong><p><code>styleVariant</code>: <code>ROOT</code> or <code>STANDARD</code>. <code>colorToken</code>: <code>default</code>, <code>white</code>, <code>gray</code>, <code>slate</code>, <code>charcoal</code>, <code>muted-blue</code>, <code>muted-green</code>, <code>muted-amber</code>, or <code>muted-rose</code>. <code>edgeType</code>: <code>SMOOTHSTEP</code>, <code>STRAIGHT</code>, or <code>BEZIER</code>.</p></div>
     <div><strong>React Flow files</strong><p>Also accepted: nodes with <code>position: {'{ x, y }'}</code> and <code>data: {'{ title, content, nodeType, styleVariant }'}</code>, plus edges with <code>source</code> and <code>target</code>.</p></div>
    </div>
   </div>
  </section></div>}
 </section>
}
