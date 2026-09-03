// @vitest-environment jsdom
/* eslint-disable @typescript-eslint/no-this-alias -- capture the browser-created download anchor for assertion */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { applyPngEdgeStyles, centeredNodePosition, includeInPng, MIN_MAP_ZOOM, pngDimensions, pngFilename, triggerPngDownload, visibleFlowCenter } from './mindMapGeometry';

describe('mind-map viewport geometry',()=>{
 it('uses the configured expanded minimum zoom',()=>expect(MIN_MAP_ZOOM).toBe(.05));
 it('centers a new node at 1x and accounts for canvas offsets',()=>{
  const center=visibleFlowCenter({left:100,top:50,width:800,height:600},point=>point);
  expect(centeredNodePosition(center,[])).toEqual({x:380,y:310});
 });
 it('centers after pan and zoom without changing the viewport',()=>{
  const viewport={x:-300,y:120,zoom:.2},screenToFlow=({x,y}:{x:number;y:number})=>({x:(x-viewport.x)/viewport.zoom,y:(y-viewport.y)/viewport.zoom});
  const before={...viewport},center=visibleFlowCenter({left:20,top:40,width:1000,height:500},screenToFlow);
  expect(centeredNodePosition(center,[])).toEqual({x:3980,y:810});expect(viewport).toEqual(before);
 });
 it('uses deterministic collision offsets for repeated insertion',()=>{
  const first=centeredNodePosition({x:500,y:500},[]),second=centeredNodePosition({x:500,y:500},[{position:first}]);
  expect(first).toEqual({x:380,y:460});expect(second).not.toEqual(first);
 });
});

describe('mind-map PNG export helpers',()=>{
 beforeEach(()=>vi.restoreAllMocks());
 it('creates sanitized article filenames and the empty-title fallback',()=>{expect(pngFilename('A Study: Brain/Networks!')).toBe('a-study-brain-networks-mind-map.png');expect(pngFilename('  ')).toBe('mind-map.png')});
 it('uses all-node bounds plus padding rather than viewport dimensions',()=>expect(pngDimensions({x:-500,y:100,width:2400,height:900},64)).toEqual({width:2528,height:1028,transform:'translate(564px, -36px) scale(1)'}));
 it('excludes handles and resize controls while retaining node rich text and edges',()=>{const handle=document.createElement('div'),content=document.createElement('div'),edge=document.createElement('path');handle.className='react-flow__handle';content.className='research-node-description';edge.classList.add('react-flow__edge-path');expect(includeInPng(handle)).toBe(false);expect(includeInPng(content)).toBe(true);expect(includeInPng(edge as unknown as HTMLElement)).toBe(true)});
 it('triggers a real PNG download with the requested filename',()=>{let clicked:HTMLAnchorElement|undefined;const click=vi.spyOn(HTMLAnchorElement.prototype,'click').mockImplementation(function(this:HTMLAnchorElement){clicked=this});triggerPngDownload('data:image/png;base64,abc','paper-mind-map.png');expect(click).toHaveBeenCalledOnce();expect(clicked?.download).toBe('paper-mind-map.png');expect(clicked?.href).toContain('data:image/png')});
 it('applies export colors to edges and markers, then restores live styles',()=>{const root=document.createElement('div');root.innerHTML='<svg><path class="react-flow__edge-path" style="stroke: red"></path><marker><path></path></marker></svg>';const edge=root.querySelector<SVGElement>('.react-flow__edge-path')!,marker=root.querySelector<SVGElement>('marker path')!,restore=applyPngEdgeStyles(root);expect(edge.style.stroke).toBe('#475569');expect(edge.style.strokeWidth).toBe('2px');expect(marker.style.fill).toBe('#475569');restore();expect(edge.style.stroke).toBe('red');expect(marker.getAttribute('style')).toBeNull()});
});
