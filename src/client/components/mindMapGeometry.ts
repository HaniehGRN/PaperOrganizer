export type Point={x:number;y:number};
export type PositionedNode={position:Point;measured?:{width?:number;height?:number}|null};

export const DEFAULT_NODE_SIZE={width:240,height:80};
export const MIN_MAP_ZOOM=.05;

export function visibleFlowCenter(rect:{left:number;top:number;width:number;height:number},screenToFlowPosition:(point:Point)=>Point){return screenToFlowPosition({x:rect.left+rect.width/2,y:rect.top+rect.height/2})}

const overlaps=(a:{x:number;y:number;width:number;height:number},b:{x:number;y:number;width:number;height:number})=>a.x<b.x+b.width&&a.x+a.width>b.x&&a.y<b.y+b.height&&a.y+a.height>b.y;

export function centeredNodePosition(center:Point,nodes:PositionedNode[],size=DEFAULT_NODE_SIZE):Point{
 const origin={x:center.x-size.width/2,y:center.y-size.height/2};
 const horizontal=size.width+24,vertical=size.height+24,offsets=[{x:0,y:0},{x:horizontal,y:0},{x:-horizontal,y:0},{x:0,y:vertical},{x:0,y:-vertical},{x:horizontal,y:vertical},{x:-horizontal,y:vertical},{x:horizontal,y:-vertical},{x:-horizontal,y:-vertical}];
 const existing=nodes.map(node=>({x:node.position.x,y:node.position.y,width:node.measured?.width??size.width,height:node.measured?.height??size.height}));
 for(const offset of offsets){const candidate={x:origin.x+offset.x,y:origin.y+offset.y,width:size.width,height:size.height};if(!existing.some(node=>overlaps(candidate,node)))return {x:candidate.x,y:candidate.y}}
 const step=(size.width+24)*(Math.floor(nodes.length/offsets.length)+1);return {x:origin.x+step,y:origin.y};
}

export function pngFilename(articleTitle:string){const clean=articleTitle.normalize('NFKD').replace(/[^a-zA-Z0-9]+/g,'-').replace(/^-+|-+$/g,'').toLowerCase().slice(0,120);return clean?`${clean}-mind-map.png`:'mind-map.png'}

export function pngDimensions(bounds:{x:number;y:number;width:number;height:number},padding=64){return {width:Math.max(1,Math.ceil(bounds.width+padding*2)),height:Math.max(1,Math.ceil(bounds.height+padding*2)),transform:`translate(${padding-bounds.x}px, ${padding-bounds.y}px) scale(1)`}}

export function includeInPng(element:HTMLElement){return !element.classList?.contains('react-flow__handle')&&!element.classList?.contains('react-flow__resize-control')&&!element.classList?.contains('react-flow__edgeupdater')}

export function applyPngEdgeStyles(root:HTMLElement){
 const elements=[...root.querySelectorAll<SVGElement>('.react-flow__edge-path, marker path, marker polygon, marker polyline')];
 const previous=elements.map(element=>element.getAttribute('style'));
 elements.forEach(element=>{element.style.stroke='#475569';element.style.strokeWidth='2px';element.style.opacity='1';if(element.closest('marker'))element.style.fill='#475569'});
 return ()=>elements.forEach((element,index)=>{const style=previous[index]??null;style===null?element.removeAttribute('style'):element.setAttribute('style',style)});
}

export function triggerPngDownload(dataUrl:string,filename:string){const anchor=document.createElement('a');anchor.download=filename;anchor.href=dataUrl;anchor.click()}

export const nextFrame=()=>new Promise<void>(resolve=>requestAnimationFrame(()=>resolve()));
